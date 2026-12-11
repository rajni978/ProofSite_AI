
import "dotenv/config";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import mongoose from "mongoose";

import { connectToMongo } from "../config/database";
import { getServerEnvironment } from "../config/environment";
import { User } from "../models/user.model";

function readHiddenInput(label: string): Promise<string> {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    return Promise.reject(
      new Error("Run this script from an interactive terminal"),
    );
  }

  return new Promise((resolve, reject) => {
    let value = "";

    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();

    const finish = (error?: Error) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdout.write("\n");

      if (error) reject(error);
      else resolve(value);
    };

    const onData = (chunk: Buffer | string) => {
      for (const character of chunk.toString()) {
        if (character === "\u0003") {
          finish(new Error("Recovery cancelled"));
          return;
        }

        if (character === "\r" || character === "\n") {
          finish();
          return;
        }

        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
          continue;
        }

        if (character >= " ") value += character;
      }
    };

    stdin.on("data", onData);
  });
}

async function recoverAdmin(): Promise<void> {
  const { MONGODB_URI } = getServerEnvironment();

  await connectToMongo(MONGODB_URI);

  const admins = await User.find({
    role: "ADMIN",
    status: "ACTIVE",
  }).select("+password");

  if (admins.length === 0) {
    console.log("No active Admin accounts were found.");
    return;
  }

  console.log("\nExisting Admin accounts:\n");

  admins.forEach((admin, index) => {
    console.log(
      `${index + 1}. ${admin.fullName} | ${admin.email}`,
    );
  });

  const prompts = createInterface({
    input: stdin,
    output: stdout,
  });

  const selection = await prompts.question(
    "\nEnter the number of the account to recover: ",
  );

  prompts.close();

  const selectedIndex = Number(selection) - 1;

  if (
    !Number.isInteger(selectedIndex) ||
    selectedIndex < 0 ||
    selectedIndex >= admins.length
  ) {
    throw new Error("Invalid account selection");
  }

  const admin = admins[selectedIndex];

  const password = await readHiddenInput(
    "Enter your new password (input hidden): ",
  );

  const confirmPassword = await readHiddenInput(
    "Confirm your new password (input hidden): ",
  );

  if (
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new Error(
      "Password must be at least 8 characters and at most 72 bytes",
    );
  }

  if (password !== confirmPassword) {
    throw new Error("Passwords do not match");
  }

  admin.password = password;
  await admin.save();

  console.log("\nAdmin password updated successfully.");
  console.log(`Admin email: ${admin.email}`);
  console.log("You can now log in through your webpage.");
}

recoverAdmin()
  .catch((error: unknown) => {
    console.error(
      "Admin recovery failed:",
      error instanceof Error ? error.message : "Unknown error",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });

