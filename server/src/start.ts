import 'dotenv/config'
import app from './index.ts'
const host =
  process.env.NODE_ENV === 'development' && process.env.TEST_PRODUCTION !== '1'
    ? '0.0.0.0'
    : '127.0.0.1'
app.listen(Number(process.env.PORT || 4000), host)
