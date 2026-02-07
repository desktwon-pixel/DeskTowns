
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
const PROJECT_ROOT = path.resolve(__dirname, '..');

const SUPABASE_URL = process.env.SUPABASE_URL;
// Prefer Service Role Key for admin tasks like bulk upload
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_KEY) are required in .env file.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const BUCKET_NAME = 'desktwon-pixel';

// Directories and files to ignore
const IGNORE_LIST = [
  'node_modules',
  '.git',
  '.local',
  'dist',
  '.DS_Store',
  'thumbs.db'
];

async function getAllFiles(dirPath: string, arrayOfFiles: string[] = []) {
  const files = fs.readdirSync(dirPath);

  for (const file of files) {
    if (IGNORE_LIST.includes(file)) continue;

    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      await getAllFiles(fullPath, arrayOfFiles);
    } else {
      arrayOfFiles.push(fullPath);
    }
  }

  return arrayOfFiles;
}

async function uploadProject() {
  console.log(`Starting project upload to bucket: ${BUCKET_NAME}`);
  console.log(`Using Key: ${SUPABASE_KEY.substring(0, 10)}...`);

  // Check/Create bucket
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) {
    console.error('Error listing buckets:', listError.message);
    process.exit(1);
  }

  let bucketExists = buckets.find(b => b.name === BUCKET_NAME);
  if (!bucketExists) {
    console.log(`Bucket '${BUCKET_NAME}' not found. Creating...`);
    const { error: createError } = await supabase.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: 52428800, // 50MB
    });
    if (createError) {
      console.error('Error creating bucket:', createError.message);
      process.exit(1);
    }
    console.log(`Bucket '${BUCKET_NAME}' created.`);
  } else {
    console.log(`Bucket '${BUCKET_NAME}' exists.`);
  }

  // Get all files
  console.log('Scanning project files...');
  const allFiles = await getAllFiles(PROJECT_ROOT);
  console.log(`Found ${allFiles.length} files to upload.`);

  let successCount = 0;
  let failCount = 0;

  for (const filePath of allFiles) {
    // Calculate relative path for storage key
    const relativePath = path.relative(PROJECT_ROOT, filePath).replace(/\\/g, '/');
    const contentType = mime.lookup(filePath) || 'application/octet-stream';
    const fileContent = fs.readFileSync(filePath);

    console.log(`Uploading: ${relativePath}`);
    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(relativePath, fileContent, {
        contentType,
        upsert: true
      });

    if (error) {
      console.error(`Failed to upload ${relativePath}:`, error.message);
      failCount++;
    } else {
      successCount++;
    }
  }

  console.log('------------------------------------------------');
  console.log(`Upload complete.`);
  console.log(`Success: ${successCount}`);
  console.log(`Failed: ${failCount}`);
}

uploadProject().catch(err => {
  console.error('Unexpected error:', err);
});
