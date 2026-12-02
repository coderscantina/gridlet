import { ConditionalCheckFailedException, type DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  BatchGetCommand,
  BatchWriteCommand,
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  paginateQuery,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
  type QueryCommandInput,
} from '@aws-sdk/lib-dynamodb'
import type { Player, Saved } from '@/core/contract'
import { gameIds } from '@/core/verify'
import { rankKey, type Challenge, type Passkey, type Result, type Store } from './store'

const FRIEND = 'friend#'

/**
 * One table. Everything about a player shares the partition `player#<id>`, so deleting the
 * partition deletes the player. The `board` index sorts results per game and day by rank.
 * DynamoDB removes rows some time after `expiresAt` (in seconds), so reads check it too.
 */
export function dynamoStore(client: DynamoDBClient, table: string): Store {
  const db = DynamoDBDocumentClient.from(client, { marshallOptions: { removeUndefinedValues: true } })
  const player = (id: string) => `player#${id}`
  const challengeKey = (id: string) => ({ pk: `challenge#${id}`, sk: 'challenge' })
  const passkeyRow = (playerId: string, passkey: Passkey) => ({ pk: player(playerId), sk: `passkey#${passkey.id}`, ...passkey })
  const seconds = (ms: number) => Math.floor(ms / 1000)
  const onBoard = (game: string, day: string) => ({
    TableName: table,
    IndexName: 'board',
    KeyConditionExpression: 'board = :board',
    ExpressionAttributeValues: { ':board': `${game}#${day}` },
  })

  async function queryAll(input: QueryCommandInput) {
    const rows: Record<string, unknown>[] = []
    for await (const page of paginateQuery({ client: db }, input)) rows.push(...(page.Items ?? []))
    return rows
  }

  async function getAll(keys: { pk: string; sk: string }[]) {
    const rows: Record<string, unknown>[] = []
    for (let i = 0; i < keys.length; i += 100) {
      let pending = keys.slice(i, i + 100)
      while (pending.length) {
        const { Responses, UnprocessedKeys } = await db.send(new BatchGetCommand({ RequestItems: { [table]: { Keys: pending } } }))
        rows.push(...(Responses?.[table] ?? []))
        pending = (UnprocessedKeys?.[table]?.Keys ?? []) as typeof pending
      }
    }
    return rows
  }

  async function deleteAll(keys: { pk: string; sk: string }[]) {
    for (let i = 0; i < keys.length; i += 25) {
      let pending = keys.slice(i, i + 25).map((Key) => ({ DeleteRequest: { Key } }))
      while (pending.length) {
        const { UnprocessedItems } = await db.send(new BatchWriteCommand({ RequestItems: { [table]: pending } }))
        pending = (UnprocessedItems?.[table] ?? []) as typeof pending
      }
    }
  }

  const friendship = (a: string, b: string) => [
    { pk: player(a), sk: `${FRIEND}${b}` },
    { pk: player(b), sk: `${FRIEND}${a}` },
  ]

  return {
    async putChallenge(id, challenge, expiresAt) {
      await db.send(new PutCommand({ TableName: table, Item: { ...challengeKey(id), challenge, expiresAt: seconds(expiresAt) } }))
    },
    async takeChallenge(id, now) {
      const { Attributes } = await db.send(new DeleteCommand({ TableName: table, Key: challengeKey(id), ReturnValues: 'ALL_OLD' }))
      return Attributes && Attributes.expiresAt > seconds(now) ? (Attributes.challenge as Challenge) : null
    },
    async createPlayer({ id, name }, passkey) {
      await db.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: { TableName: table, Item: { pk: player(id), sk: 'profile', id, name }, ConditionExpression: 'attribute_not_exists(pk)' },
            },
            { Put: { TableName: table, Item: passkeyRow(id, passkey) } },
          ],
        }),
      )
    },
    async getPlayers(ids) {
      if (!ids.length) return []
      const Keys = ids.map((id) => ({ pk: player(id), sk: 'profile' }))
      return (await getAll(Keys)).map(({ id, name }) => ({ id, name }) as Player)
    },
    async renamePlayer({ id, name }) {
      await db.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: player(id), sk: 'profile' },
          UpdateExpression: 'SET #name = :name',
          ConditionExpression: 'attribute_exists(pk)',
          ExpressionAttributeNames: { '#name': 'name' },
          ExpressionAttributeValues: { ':name': name },
        }),
      )
    },
    async deletePlayer(id) {
      const rows = await queryAll({
        TableName: table,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': player(id) },
        ProjectionExpression: 'pk, sk',
        ConsistentRead: true,
      })
      const keys = rows as { pk: string; sk: string }[]
      // The other half of a friendship is in the friend's partition.
      const friends = keys.flatMap(({ sk }) => (sk.startsWith(FRIEND) ? friendship(id, sk.slice(FRIEND.length))[1]! : []))
      await deleteAll([...friends, ...keys])
    },
    async getPasskeys(playerId) {
      const rows = await queryAll({
        TableName: table,
        KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
        ExpressionAttributeValues: { ':pk': player(playerId), ':prefix': 'passkey#' },
        ConsistentRead: true,
      })
      return rows.map((row) => {
        const { id, publicKey, counter, transports } = row as unknown as Passkey
        return { id, publicKey: new Uint8Array(publicKey), counter, transports }
      })
    },
    async putPasskey(playerId, passkey) {
      await db.send(new PutCommand({ TableName: table, Item: passkeyRow(playerId, passkey) }))
    },
    async putSession(playerId, tokenHash, expiresAt) {
      await db.send(
        new PutCommand({ TableName: table, Item: { pk: player(playerId), sk: `session#${tokenHash}`, expiresAt: seconds(expiresAt) } }),
      )
    },
    async hasSession(playerId, tokenHash, now) {
      const Key = { pk: player(playerId), sk: `session#${tokenHash}` }
      const { Item } = await db.send(new GetCommand({ TableName: table, Key, ConsistentRead: true }))
      return Boolean(Item && Item.expiresAt > seconds(now))
    },
    async deleteSession(playerId, tokenHash) {
      await db.send(new DeleteCommand({ TableName: table, Key: { pk: player(playerId), sk: `session#${tokenHash}` } }))
    },
    async addResult(result) {
      const { playerId, game, day } = result
      const Item = {
        pk: player(playerId),
        sk: `result#${game}#${day}`,
        // Without these two, a row isn't part of the index.
        ...(!result.unranked && { board: `${game}#${day}`, rank: rankKey(result) }),
        ...result,
      }
      try {
        await db.send(new PutCommand({ TableName: table, Item, ConditionExpression: 'attribute_not_exists(pk)' }))
      } catch (error) {
        if (!(error instanceof ConditionalCheckFailedException)) throw error
      }
    },
    async getResult(playerId, game, day) {
      const Key = { pk: player(playerId), sk: `result#${game}#${day}` }
      const { Item } = await db.send(new GetCommand({ TableName: table, Key, ConsistentRead: true }))
      return (Item as Result | undefined) ?? null
    },
    async getResults(playerId, from) {
      const games = gameIds.map((game) =>
        queryAll({
          TableName: table,
          KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
          ExpressionAttributeValues: { ':pk': player(playerId), ':from': `result#${game}#${from}`, ':to': `result#${game}#~` },
        }),
      )
      return (await Promise.all(games)).flat() as unknown as Result[]
    },
    async getDayResults(playerIds, day) {
      const keys = playerIds.flatMap((id) => gameIds.map((game) => ({ pk: player(id), sk: `result#${game}#${day}` })))
      return (await getAll(keys)) as unknown as Result[]
    },
    async putInvite({ from, token }, expiresAt) {
      await db.send(new PutCommand({ TableName: table, Item: { pk: player(from), sk: `invite#${token}`, expiresAt: seconds(expiresAt) } }))
    },
    async hasInvite({ from, token }, now) {
      const { Item } = await db.send(new GetCommand({ TableName: table, Key: { pk: player(from), sk: `invite#${token}` } }))
      return Boolean(Item && Item.expiresAt > seconds(now))
    },
    async addFriends(a, b) {
      await db.send(new TransactWriteCommand({ TransactItems: friendship(a, b).map((Item) => ({ Put: { TableName: table, Item } })) }))
    },
    async removeFriends(a, b) {
      await deleteAll(friendship(a, b))
    },
    async getFriends(playerId) {
      const rows = await queryAll({
        TableName: table,
        KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
        ExpressionAttributeValues: { ':pk': player(playerId), ':prefix': FRIEND },
        ConsistentRead: true,
      })
      return rows.map((row) => (row.sk as string).slice(FRIEND.length))
    },
    async putSaved(playerId, saved) {
      await db.send(new PutCommand({ TableName: table, Item: { pk: player(playerId), sk: 'saved', saved } }))
    },
    async getSaved(playerId) {
      const { Item } = await db.send(new GetCommand({ TableName: table, Key: { pk: player(playerId), sk: 'saved' } }))
      return (Item?.saved as Saved | undefined) ?? null
    },
    async topResults(game, day, limit) {
      const { Items } = await db.send(new QueryCommand({ ...onBoard(game, day), Limit: limit }))
      return (Items ?? []) as Result[]
    },
    async countResults(game, day, than) {
      const all = onBoard(game, day)
      const input: QueryCommandInput = than
        ? {
            ...all,
            KeyConditionExpression: 'board = :board AND #rank < :rank',
            ExpressionAttributeNames: { '#rank': 'rank' },
            ExpressionAttributeValues: { ...all.ExpressionAttributeValues, ':rank': rankKey(than) },
          }
        : all
      let count = 0
      for await (const page of paginateQuery({ client: db }, { ...input, Select: 'COUNT' })) count += page.Count ?? 0
      return count
    },
  }
}
