import bcrypt from "bcryptjs";

// Read from stdin to avoid storing a password in source or command-line arguments.
let password = "";
process.stdin.setEncoding("utf8");
for await (const part of process.stdin) password += part;
password = password.replace(/\r?\n$/, "");
if (!password || Buffer.byteLength(password) > 72) {
  throw new Error("Provide a nonempty password of at most 72 UTF-8 bytes through stdin.");
}
process.stdout.write((await bcrypt.hash(password, 12)) + "\n");
