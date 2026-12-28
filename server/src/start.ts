import 'dotenv/config'
import app from './index.ts'
app.listen(Number(process.env.PORT || 4000), '127.0.0.1')
