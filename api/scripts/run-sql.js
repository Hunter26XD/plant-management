// Chạy một file SQL trên DATABASE_URL: node scripts/run-sql.js ../db/ten-file.sql
require('dotenv').config();
const { readFileSync } = require('node:fs');
const { Client } = require('pg');

async function main(file) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const result = await client.query(readFileSync(file, 'utf8'));
    if (Array.isArray(result)) return console.log('OK');
    console.log('Số dòng:', result.rows.length);
    if (result.rows.length) console.table(result.rows);
  } finally {
    await client.end();
  }
}

main(process.argv[2]).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
