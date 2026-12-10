/**
 * La intranet no usa usuarios finales de users-permissions: el login es Entra
 * ID en el UI. El plugin se queda porque su rol Public es el que da lectura
 * sin token a INTRANET-JDH-UI (ver `src/bootstrap/production-access.ts`),
 * pero el tipo User se oculta del Content Manager y del Content-Type Builder
 * para que nadie cree usuarios que no sirven para nada.
 */

interface PluginContentType {
  schema: { pluginOptions?: Record<string, unknown> };
}

interface UsersPermissionsPlugin {
  contentTypes: Record<string, PluginContentType>;
}

export default (plugin: UsersPermissionsPlugin) => {
  const { schema } = plugin.contentTypes.user;
  schema.pluginOptions = {
    ...schema.pluginOptions,
    'content-manager': { visible: false },
    'content-type-builder': { visible: false },
  };
  return plugin;
};
