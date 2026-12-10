import * as React from 'react';
import { useForm } from '@strapi/strapi/admin';

/**
 * Aviso al publicar una noticia fijada cuando ya hay otra fijada.
 *
 * Solo puede haber una noticia fijada (la home muestra una sola destacada).
 * Este envoltorio de la acción "Publicar" del Content Manager pregunta antes
 * de reemplazarla:
 *   - Confirmar: se publica y el servidor desfija la anterior
 *     (`src/noticias/fijada-unica.ts`).
 *   - Cancelar: no se publica, "Fijada" vuelve a quedar apagada en el
 *     formulario (sin guardar) y la anterior sigue fijada.
 *
 * Se apoya en la acción original: llama a la PublishAction de Strapi (es un
 * componente de "descripción", así que sus hooks corren dentro de este) y
 * reutiliza su `dialog.onConfirm`, que es el que ejecuta la publicación. Para
 * cualquier otro content type devuelve la acción original tal cual.
 *
 * La fijada actual se lee de la API pública (`/api/noticias`, rol Public con
 * `find`, ver `src/bootstrap/production-access.ts`), que solo devuelve lo
 * publicado: es justo lo que muestra la home. Si esa consulta falla, se
 * publica sin aviso y el servidor igual deja una sola fijada.
 */

const UID = 'api::noticia.noticia';

interface NoticiaFijada {
  documentId: string;
  title: string;
}

interface ActionProps {
  model: string;
  documentId?: string;
}

interface ActionDialog {
  type: 'dialog' | 'modal' | 'notification';
  onConfirm?: () => void | Promise<void>;
  [key: string]: unknown;
}

interface ActionDescription {
  onClick?: (event: React.SyntheticEvent) => boolean | void | Promise<boolean | void>;
  dialog?: ActionDialog;
  [key: string]: unknown;
}

export type DocumentActionComponent = ((props: ActionProps) => ActionDescription | null) & {
  type?: string;
  position?: unknown;
};

async function buscarOtraFijada(documentId: string | undefined): Promise<NoticiaFijada | null> {
  const backendURL = (window as { strapi?: { backendURL?: string } }).strapi?.backendURL ?? '';
  const query = new URLSearchParams({
    'filters[pinned][$eq]': 'true',
    'fields[0]': 'title',
    'pagination[pageSize]': '10',
  });
  try {
    const response = await fetch(`${backendURL}/api/noticias?${query}`, { credentials: 'omit' });
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: NoticiaFijada[] };
    return body.data?.find((noticia) => noticia.documentId !== documentId) ?? null;
  } catch {
    return null;
  }
}

export function conNoticiaFijadaUnica(Original: DocumentActionComponent): DocumentActionComponent {
  const PublicarNoticiaFijada: DocumentActionComponent = (props) => {
    const base = Original(props);
    const getValues = useForm('PublicarNoticiaFijada', (state) => state.getValues, false);
    const onChange = useForm('PublicarNoticiaFijada', (state) => state.onChange, false);
    const [otraFijada, setOtraFijada] = React.useState<NoticiaFijada | null>(null);

    const publicar = base?.dialog?.onConfirm;
    if (!base || props.model !== UID || !publicar || !getValues) return base;

    return {
      ...base,
      onClick: async (event) => {
        const { pinned } = getValues() as { pinned?: boolean };
        const fijada = pinned ? await buscarOtraFijada(props.documentId) : null;
        setOtraFijada(fijada);
        // false = no publicar todavía y abrir el diálogo (el nuestro).
        if (fijada) return false;
        return base.onClick?.(event);
      },
      dialog: otraFijada
        ? {
            type: 'dialog',
            variant: 'danger',
            bodyIcon: 'danger',
            title: 'Ya hay una noticia fijada',
            content: `«${otraFijada.title}» está fijada en la intranet y solo puede haber una. Si publicas esta noticia como fijada, «${otraFijada.title}» dejará de estarlo.`,
            confirmLabel: 'Publicar y fijar esta',
            onConfirm: publicar,
            onCancel: () => onChange?.('pinned', false),
          }
        : base.dialog,
    };
  };

  PublicarNoticiaFijada.type = Original.type;
  PublicarNoticiaFijada.position = Original.position;
  return PublicarNoticiaFijada;
}
