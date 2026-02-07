
import { Client } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

async function createBucket() {
  try {
    await client.connect();
    console.log('Connected to database.');

    const bucketName = 'DeskTowns';
    
    // Insert bucket if not exists
    const query = `
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES ($1, $1, true, 52428800, null)
      ON CONFLICT (id) DO UPDATE SET public = true;
    `;
    
    await client.query(query, [bucketName]);
    console.log(`Bucket '${bucketName}' created/updated via SQL.`);

    // We also need to ensure there is a policy to allow uploads if we are using the anon key.
    // However, usually if we insert via SQL we bypass RLS for the creation.
    // But for the *upload* (which uses the API key), we need RLS policies on storage.objects.
    
    // Let's create a policy to allow public uploads to this bucket for simplicity, 
    // or specifically for this project context.
    // Note: Creating policies via SQL requires ownership or superuser. The 'postgres' user usually has this.

    const policyQuery = `
      BEGIN;
      -- Enable RLS on objects if not already enabled (it usually is)
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

      -- Drop existing policies to avoid conflicts (or handle gracefully)
      DROP POLICY IF EXISTS "Public Access" ON storage.objects;
      
      -- Create policy for public read/write (since we want to upload with anon key for now)
      -- ideally we should restrict this, but for "uploading the project" task:
      CREATE POLICY "Public Access"
      ON storage.objects FOR ALL
      USING ( bucket_id = '${bucketName}' )
      WITH CHECK ( bucket_id = '${bucketName}' );
      
      COMMIT;
    `;

    await client.query(policyQuery);
    console.log('RLS policies updated for public access to the bucket.');

  } catch (err) {
    console.error('Error executing SQL:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

createBucket();
