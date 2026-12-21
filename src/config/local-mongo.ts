import { spawn } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import mongoose from 'mongoose';

const directory = resolve('.mongo-local');
const windowsBinary = 'C:/Program Files/MongoDB/Server/9.0/bin/mongod.exe';
const binary = process.env.MONGOD_PATH || (existsSync(windowsBinary) ? windowsBinary : 'mongod');
const address = '127.0.0.1:27018';

async function start(): Promise<void> {
  mkdirSync(directory, { recursive: true });
  const server = spawn(binary, [
    '--dbpath', directory, '--replSet', 'rs0', '--port', '27018',
    '--bind_ip', '127.0.0.1', '--logpath', resolve(directory, 'server.log'), '--logappend',
  ], { stdio: 'inherit' });
  const client = new mongoose.mongo.MongoClient('mongodb://' + address, {
    directConnection: true, serverSelectionTimeoutMS: 20000,
  });
  try {
    await client.connect();
    const admin = client.db('admin');
    const options = await admin.command({ getCmdLineOpts: 1 });
    if (options.parsed.storage.dbPath !== directory || server.exitCode !== null) {
      throw new Error('Another instance is using port 27018');
    }
    const hello = await admin.command({ hello: 1 });
    if (!hello.setName) {
      await admin.command({ replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: address }] } });
    }
    await mongoose.connect('mongodb://' + address + '/riolabs?replicaSet=rs0');
    await mongoose.disconnect();
    console.log('MongoDB replica set ready at ' + address);
  } catch (error) {
    server.kill();
    throw error;
  } finally {
    await client.close();
  }
}

void start();
