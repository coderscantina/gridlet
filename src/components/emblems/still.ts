import type { InjectionKey } from 'vue'

/** Provided where emblems are on show together. They skip their moment and rest from the start. */
export const stillEmblems: InjectionKey<boolean> = Symbol('still emblems')
