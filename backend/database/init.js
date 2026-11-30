import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execute, testConnection, closeConnection } from './sql.js'
import { getDatabricksConfig, qualifiedTable } from '../config/env.js'

const backendDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const projectDir = path.dirname(backendDir)

function splitSql(source) {
  return source.split(/;\s*(?:\r?\n|$)/).map((statement) => statement.trim()).filter(Boolean)
}

let stage = 'loading configuration'
try {
  const { catalog, schema } = getDatabricksConfig()
  console.log(`Connecting to Databricks catalog ${catalog}, schema ${schema}...`)
  stage = 'checking warehouse connection'
  await execute('SELECT 1 AS connected', [], { useSchema: false })
  stage = 'creating or checking the Unity Catalog schema'
  await execute(`CREATE SCHEMA IF NOT EXISTS \`${catalog}\`.\`${schema}\``, [], { useSchema: false })
  stage = 'selecting the Unity Catalog schema'
  await testConnection()
  stage = 'creating Delta tables'
  const schemaSql = await fs.readFile(path.join(projectDir, 'database', 'schema.sql'), 'utf8')
  for (const statement of splitSql(schemaSql)) {
    await execute(statement)
  }
  stage = 'seeding reference departments'
  const seedSql = await fs.readFile(path.join(projectDir, 'database', 'seed.sql'), 'utf8')
  for (const statement of splitSql(seedSql.replace(/^\s*--.*(?:\r?\n|$)/gm, ''))) {
    await execute(statement)
  }
  console.log(`Delta tables and reference departments are ready in ${qualifiedTable('USERS').split('.').slice(0, 2).join('.')}.${schema}.`)
} catch (error) {
  console.error(`Database initialization failed while ${stage}: ${error.message}`)
  process.exitCode = 1
} finally {
  await closeConnection().catch(() => {})
}
