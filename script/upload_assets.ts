
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import mime from 'mime-types';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Error: SUPABASE_URL and SUPABASE_KEY (or SUPABASE_SERVICE_ROLE_KEY) are required in .env file.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const BUCKET_NAME = 'DeskTowns';
const ASSETS_DIR = path.resolve(__dirname, '../attached_assets');

async function uploadAssets() {
  console.log(`Starting upload to bucket: ${BUCKET_NAME}`);
  
  // Check if bucket exists, if not try to create it
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  
  if (listError) {
    console.error('Error listing buckets:', listError.message);
    process.exit(1);
  }

  const bucketExists = buckets.find(b => b.name === BUCKET_NAME);
  
  if (!bucketExists) {
    console.log(`Bucket '${BUCKET_NAME}' does not exist. Attempting to create it...`);
    const { data, error: createError } = await supabase.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: 52428800, // 50MB
    });
    
    if (createError) {
      console.error('Error creating bucket:', createError.message);
      console.log('Please create the bucket manually in your Supabase dashboard.');
      process.exit(1);
    }
    console.log(`Bucket '${BUCKET_NAME}' created successfully.`);
  } else {
    console.log(`Bucket '${BUCKET_NAME}' found.`);
  }

  // Read files from assets directory
  if (!fs.existsSync(ASSETS_DIR)) {
    console.error(`Assets directory not found: ${ASSETS_DIR}`);
    process.exit(1);
  }

  const files = fs.readdirSync(ASSETS_DIR);
  console.log(`Found ${files.length} files to upload.`);

  for (const file of files) {
    const filePath = path.join(ASSETS_DIR, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) continue;

    const fileContent = fs.readFileSync(filePath);
    const contentType = mime.lookup(filePath) || 'application/octet-stream';

    console.log(`Uploading ${file}...`);
    
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(file, fileContent, {
        contentType: contentType,
        upsert: true
      });

    if (error) {
      console.error(`Failed to upload ${file}:`, error.message);
    } else {
      console.log(`Successfully uploaded ${file}`);
    }
  }

  console.log('Upload process completed.');
}

uploadAssets().catch(err => {
  console.error('Unexpected error:', err);
});
