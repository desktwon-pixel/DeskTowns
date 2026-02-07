
import { Client } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

async function checkPolicies() {
  try {
    await client.connect();
    
    const res = await client.query(`
      SELECT policyname, cmd, qual, with_check 
      FROM pg_policies 
      WHERE schemaname = 'storage' AND tablename = 'objects';
    `);
    
    console.log('Policies on storage.objects:');
    res.rows.forEach(r => {
      console.log(`- ${r.policyname} (${r.cmd})`);
      console.log(`  USING: ${r.qual}`);
      console.log(`  CHECK: ${r.with_check}`);
    });

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

checkPolicies();
