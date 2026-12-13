#!/usr/bin/env node
/**
 * Crea el primer usuario superadministrador de una instalación de GUSTOS.
 *
 * Hace falta una sola vez, justo después de crear la base de datos: el resto de
 * usuarios se invitan desde el panel (/admin/users), y para invitar hay que
 * poder entrar antes como superadmin.
 *
 * Uso:
 *   node scripts/create-superadmin.mjs <email> ["Nombre completo"]
 *
 * Lee NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY de .env.local (o del
 * entorno). La contraseña se pide por teclado; también se puede pasar en la
 * variable SUPERADMIN_PASSWORD.
 */
import { readFileSync, existsSync } from "node:fs";
import { createInterface } from "node:readline";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key] === undefined) {
      process.env[key] = raw.replace(/^["']|["']$/g, "");
    }
  }
}

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const write = rl._writeToOutput.bind(rl);
    rl._writeToOutput = (text) => {
      // Muestra la pregunta, pero no lo que se teclea.
      if (text.includes(question)) write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

// Mismas reglas que la aplicación (src/lib/validation/password.ts).
function passwordProblem(password) {
  if (password.length < 10) return "debe tener al menos 10 caracteres";
  if (!/[A-Za-z]/.test(password)) return "debe incluir al menos una letra";
  if (!/[0-9]/.test(password)) return "debe incluir al menos un número";
  if (!/[^A-Za-z0-9]/.test(password)) return "debe incluir al menos un símbolo";
  return null;
}

loadEnvFile(".env.local");

const [email, fullName = "Administrador"] = process.argv.slice(2);
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  fail('indica un email válido.\nUso: node scripts/create-superadmin.mjs <email> ["Nombre completo"]');
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  fail("faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY (revisa .env.local).");
}

const password =
  process.env.SUPERADMIN_PASSWORD ?? (await askHidden("Contraseña del superadmin: "));
const problem = passwordProblem(password);
if (problem) fail(`la contraseña ${problem}.`);

const supabase = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: created, error: createError } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});
if (createError) fail(`no se ha podido crear el usuario: ${createError.message}`);

const now = new Date().toISOString();
const { error: profileError } = await supabase.from("profiles").insert({
  id: created.user.id,
  role: "superadmin",
  school_id: null,
  full_name: fullName,
  language: "es",
  accepted_terms: true,
  accepted_terms_at: now,
  accepted_privacy_at: now,
});
if (profileError) {
  // Sin perfil el usuario no podría entrar: se deshace el alta para poder repetirla.
  await supabase.auth.admin.deleteUser(created.user.id);
  fail(`no se ha podido crear el perfil: ${profileError.message}`);
}

console.log(`Superadmin creado: ${email}`);
console.log("Ya puedes entrar en /admin-login con ese email y la contraseña elegida.");
