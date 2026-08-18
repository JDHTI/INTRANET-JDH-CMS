import type { Schema, Struct } from '@strapi/strapi';

export interface ContenidoSeccion extends Struct.ComponentSchema {
  collectionName: 'components_contenido_secciones';
  info: {
    displayName: 'Secci\u00F3n';
    icon: 'align-left';
  };
  attributes: {
    texto: Schema.Attribute.Blocks;
  };
}

export interface NotificacionesNotificacion extends Struct.ComponentSchema {
  collectionName: 'components_notificaciones_notificaciones';
  info: {
    description: 'Env\u00EDo opcional de una notificaci\u00F3n a la campana de la intranet al publicar';
    displayName: 'Notificaci\u00F3n';
    icon: 'bell';
  };
  attributes: {
    areas: Schema.Attribute.Relation<'oneToMany', 'api::area.area'>;
    audiencia: Schema.Attribute.Enumeration<['todos', 'sede', 'area']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'todos'>;
    enviar: Schema.Attribute.Boolean &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<false>;
    mensaje: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 200;
      }>;
    prioridad: Schema.Attribute.Enumeration<
      ['normal', 'importante', 'urgente']
    > &
      Schema.Attribute.DefaultTo<'normal'>;
    programadaPara: Schema.Attribute.DateTime;
    recordatorioDiasAntes: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 60;
          min: 1;
        },
        number
      >;
    sedes: Schema.Attribute.Relation<'oneToMany', 'api::sede.sede'>;
    titulo: Schema.Attribute.String;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'contenido.seccion': ContenidoSeccion;
      'notificaciones.notificacion': NotificacionesNotificacion;
    }
  }
}
