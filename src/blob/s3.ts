// src/blob/s3.ts
import {
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import type { BlobStore } from "./interface.js";
import { Readable } from "stream";

export class S3BlobStore implements BlobStore {
  private client: S3Client;
  private bucket: string;

  constructor(
    endpoint: string,
    bucket: string,
    accessKey?: string,
    secretKey?: string
  ) {
    this.bucket = bucket;
    this.client = new S3Client({
      endpoint,
      region: "us-east-1",
      forcePathStyle: true,
      credentials:
        accessKey && secretKey
          ? { accessKeyId: accessKey, secretAccessKey: secretKey }
          : undefined,
    });
  }

  async put(blobPath: string, stream: Readable): Promise<string> {
    const upload = new Upload({
      client: this.client,
      params: {
        Bucket: this.bucket,
        Key: blobPath,
        Body: stream,
      },
    });
    await upload.done();
    return blobPath;
  }

  async get(blobPath: string): Promise<Readable> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: blobPath,
      })
    );
    return response.Body as Readable;
  }

  async delete(blobPath: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: blobPath,
      })
    );
  }

  async exists(blobPath: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: blobPath,
        })
      );
      return true;
    } catch {
      return false;
    }
  }
}
