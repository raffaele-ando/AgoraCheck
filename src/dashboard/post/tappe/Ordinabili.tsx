/* Le slide che si spostano: col mouse, tenendo premuto col dito, o da tastiera. */
import type { ReactNode } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export function Ordinabili({
  ids,
  onOrdine,
  children,
}: {
  ids: string[];
  onOrdine: (ids: string[]) => void;
  children: ReactNode;
}) {
  const sensori = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  return (
    <DndContext
      sensors={sensori}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) =>
        over &&
        active.id !== over.id &&
        onOrdine(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
      }
      accessibility={{
        screenReaderInstructions: {
          draggable: "Premi Spazio per prendere la slide, le frecce per spostarla, di nuovo Spazio per lasciarla.",
        },
      }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}
export function Ordinabile({
  id,
  nome,
  onTocca,
  slide,
  className = "",
  children,
}: {
  id: string;
  nome: string;
  onTocca: () => void;
  slide: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <figure
      ref={setNodeRef}
      data-slide={id}
      className={`${className} ${isDragging ? "in-viaggio" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...listeners}
        aria-describedby={attributes["aria-describedby"]}
        aria-roledescription="slide che si può spostare"
        className="si-porta"
        aria-label={nome}
        onClick={onTocca}
        onKeyDown={(e) => {
          if (e.key !== "Enter") listeners?.onKeyDown?.(e);
        }}
      >
        {slide}
      </button>
      <figcaption>{children}</figcaption>
    </figure>
  );
}
