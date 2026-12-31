import { computed, ref } from 'vue';
import { droppedPaths } from '../../application/useDroppedFiles';

const current = ref<symbol | null>(null);
const count = ref(0);
const claimed = new WeakSet<Event>();
let listening = false;

const hasFiles = (event: DragEvent): boolean => [...(event.dataTransfer?.types ?? [])].includes('Files');

function listen(): void {
    if (listening) {
        return;
    }
    listening = true;
    const reset = (): void => {
        current.value = null;
    };
    window.addEventListener('dragleave', (event) => {
        if (event.relatedTarget === null) {
            reset();
        }
    });
    window.addEventListener('drop', reset);
    window.addEventListener('dragend', reset);
}

export function useDropTarget(onDrop: (paths: string[]) => void | Promise<void>) {
    listen();
    const id = Symbol('drop-target');

    function over(event: DragEvent): void {
        if (!hasFiles(event) || claimed.has(event)) {
            return;
        }
        claimed.add(event);
        event.preventDefault();
        if (event.dataTransfer !== null) {
            event.dataTransfer.dropEffect = 'link';
            count.value = event.dataTransfer.items.length;
        }
        current.value = id;
    }

    function drop(event: DragEvent): void {
        if (!hasFiles(event) || claimed.has(event)) {
            return;
        }
        claimed.add(event);
        event.preventDefault();
        current.value = null;
        const files = [...(event.dataTransfer?.files ?? [])];
        const paths = droppedPaths(files);
        if (paths.length > 0) {
            void onDrop(paths);
        }
    }

    return {
        active: computed(() => current.value === id),
        count: computed(() => count.value),
        on: { dragenter: over, dragover: over, drop },
    };
}
