import nodemailer from 'nodemailer';

async function main() {
  console.log("Creating Ethereal test account...");
  try {
    const account = await nodemailer.createTestAccount();
    console.log("Ethereal test account created successfully!");
    console.log({
      user: account.user,
      pass: account.pass,
      smtp: account.smtp,
      web: account.web
    });

    console.log("Verifying transporter...");
    const transporter = nodemailer.createTransport({
      host: account.smtp.host,
      port: account.smtp.port,
      secure: account.smtp.secure,
      auth: {
        user: account.user,
        pass: account.pass
      }
    });

    await transporter.verify();
    console.log("Transporter verification passed!");
  } catch (err: any) {
    console.error("Failed:", err.message || err);
  }
}

main();
