'use strict';

/**
 * Crea (o actualiza) una cuenta del panel de administración de Strapi sin
 * pasar por el formulario de registro de `/admin`.
 *
 *   node scripts/create-admin.js --email x@jdh.com.co --firstname Ana \
 *     --lastname Pérez --role gestor|super [--reset-password]
 *
 * Roles:
 *   super  → "Super Admin" (strapi-super-admin): acceso total.
 *   gestor → "Gestor de contenidos" (jdh-gestor-contenidos, creado en el
 *            bootstrap — ver src/bootstrap/production-access.ts).
 *
 * La contraseña se genera aleatoria y se imprime UNA vez; el usuario debe
 * cambiarla en su perfil. Si la cuenta ya existe, solo ajusta nombre y rol
 * (no toca la contraseña salvo con --reset-password).
 *
 * En producción, dentro del contenedor:
 *   docker compose ... exec cms node scripts/create-admin.js ...
 */

const crypto = require('node:crypto');

const ROLE_CODES = {
  super: 'strapi-super-admin',
  gestor: 'jdh-gestor-contenidos',
};

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

/** Cumple la política de Strapi: 8+ caracteres, mayúscula, minúscula y número. */
function generatePassword() {
  const body = crypto.randomBytes(18).toString('base64url');
  return `Jdh-${body}-9a`;
}

async function upsertAdmin({ email, firstname, lastname, role, resetPassword }) {
  const roleCode = ROLE_CODES[role];
  if (!roleCode) throw new Error(`--role debe ser uno de: ${Object.keys(ROLE_CODES).join(', ')}`);

  const roleRow = await strapi.service('admin::role').findOne({ code: roleCode });
  if (!roleRow) throw new Error(`No existe el rol ${roleCode}. ¿Arrancó Strapi al menos una vez?`);

  const userService = strapi.service('admin::user');
  const normalizedEmail = email.toLowerCase();
  const existing = await strapi.db
    .query('admin::user')
    .findOne({ where: { email: normalizedEmail } });

  if (!existing) {
    const password = generatePassword();
    await userService.create({
      email: normalizedEmail,
      firstname,
      lastname,
      password,
      isActive: true,
      registrationToken: null,
      roles: [roleRow.id],
    });
    return { action: 'creada', password };
  }

  const data = { firstname, lastname, roles: [roleRow.id], isActive: true };
  let password;
  if (resetPassword) {
    password = generatePassword();
    data.password = password;
  }
  await userService.updateById(existing.id, data);
  return { action: 'actualizada', password };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  for (const required of ['email', 'firstname', 'lastname', 'role']) {
    if (!args[required] || args[required] === true) {
      console.error(`Falta --${required}`);
      process.exit(2);
    }
  }

  const { createStrapi, compileStrapi } = require('@strapi/strapi');
  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();
  app.log.level = 'error';

  const result = await upsertAdmin({
    email: args.email,
    firstname: args.firstname,
    lastname: args.lastname,
    role: args.role,
    resetPassword: Boolean(args['reset-password']),
  });

  console.log(`Cuenta ${result.action}: ${args.email} (${args.role})`);
  if (result.password) {
    console.log(`Contraseña temporal: ${result.password}`);
  }

  await app.destroy();
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
