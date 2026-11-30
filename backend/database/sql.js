import { DBSQLClient } from '@databricks/sql'
import { getDatabricksConfig } from '../config/env.js'

let clientPromise

async function getClient() {
  const config = getDatabricksConfig()
  if (!clientPromise) {
    const client = new DBSQLClient()
    clientPromise = client.connect({
      host: config.hostname,
      path: config.httpPath,
      token: config.token,
    }).then(() => client).catch((error) => {
      clientPromise = undefined
      throw error
    })
  }
  return clientPromise
}

/** Execute one statement and fetch all result rows before returning. */
export async function execute(sql, parameters = [], { useSchema = true } = {}) {
  const client = await getClient()
  const config = getDatabricksConfig()
  const session = await client.openSession({ initialCatalog: config.catalog })
  try {
    if (useSchema) {
      // The session is already opened in the configured catalog; selecting just
      // the schema avoids passing a nested namespace to Unity Catalog.
      const contextOperation = await session.executeStatement(`USE SCHEMA \`${config.schema}\``, { runAsync: true })
      await contextOperation.fetchAll()
      await contextOperation.close()
    }
    const operation = await session.executeStatement(sql, {
      runAsync: true,
      maxRows: 10000,
      ...(parameters.length ? { ordinalParameters: parameters } : {}),
    })
    const rows = await operation.fetchAll()
    await operation.close()
    return rows
  } finally {
    await session.close()
  }
}

export async function testConnection() {
  const rows = await execute('SELECT current_catalog() AS catalog, current_schema() AS schema, 1 AS connected')
  return rows[0]
}

export async function closeConnection() {
  if (!clientPromise) return
  const client = await clientPromise
  await client.close()
  clientPromise = undefined
}
