import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda'
import { createApp } from './app'
import { dynamoStore } from './dynamoStore'

const { ORIGIN, TABLE } = process.env as { ORIGIN: string; TABLE: string }
const app = createApp({ origin: ORIGIN, store: dynamoStore(new DynamoDBClient(), TABLE) })

/** Translates between API Gateway's HTTP API events and web requests. */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  const { method } = event.requestContext.http
  const headers = new Headers(event.headers as Record<string, string>)
  if (event.cookies) headers.set('cookie', event.cookies.join('; '))
  const body = event.body && event.isBase64Encoded ? Buffer.from(event.body, 'base64') : event.body
  const response = await app(
    new Request(new URL(event.rawPath, ORIGIN), { method, headers, body: method === 'GET' || method === 'HEAD' ? undefined : body }),
  )
  const cookies = response.headers.getSetCookie()
  response.headers.delete('set-cookie')
  return { statusCode: response.status, headers: Object.fromEntries(response.headers), cookies, body: await response.text() }
}
