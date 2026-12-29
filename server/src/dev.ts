import 'dotenv/config'
process.env.NODE_ENV ??= 'development'
process.env.MOCK_PERSIST ??= '1'
await import('./start.ts')
export {}
