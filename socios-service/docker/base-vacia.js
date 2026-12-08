// Sale con 0 si la base no tiene usuarios (recién creada), 1 si ya tiene y 2 si no se pudo revisar.
const { Client } = require('pg');

const cliente = new Client({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  user: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME ?? 'socios_db',
});

cliente
  .connect()
  .then(() => cliente.query('SELECT count(*)::int AS n FROM usuarios'))
  .then(async (r) => {
    await cliente.end();
    process.exit(r.rows[0].n === 0 ? 0 : 1);
  })
  .catch((e) => {
    console.error('No se pudo revisar si la base tiene datos:', e.message);
    process.exit(2);
  });
