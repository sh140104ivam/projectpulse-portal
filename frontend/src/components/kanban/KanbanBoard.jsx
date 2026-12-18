import { useMemo } from 'react';
import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd';
import { Plus } from 'lucide-react';
import { TASK_STATUSES } from '../../lib/constants';
import { byPosition, cn } from '../../lib/utils';
import TaskCard from './TaskCard';

/**
 * Props:
 *  tasks          flat array of tasks for the project
 *  canEdit        false => cards are not draggable and "add" buttons are hidden (Client role)
 *  priorityFilter 'ALL' | 'LOW' | 'MEDIUM' | 'HIGH'
 *  onMove(taskId, toStatus, index)  called after a drop; index is relative to the *full* column
 */
export default function KanbanBoard({ tasks, canEdit, priorityFilter, onMove, onOpen, onAdd }) {
  const columns = useMemo(() => {
    const map = Object.fromEntries(TASK_STATUSES.map((s) => [s.key, []]));
    [...tasks].sort(byPosition).forEach((t) => map[t.status]?.push(t));
    return map;
  }, [tasks]);

  const visible = (list) => (priorityFilter === 'ALL' ? list : list.filter((t) => t.priority === priorityFilter));

  const handleDragEnd = ({ destination, source, draggableId }) => {
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const toStatus = destination.droppableId;
    // Translate the drop index (relative to the filtered, visible list) into an index in the full column.
    const full = columns[toStatus].filter((t) => t.id !== draggableId);
    const shown = visible(columns[toStatus]).filter((t) => t.id !== draggableId);
    const index = destination.index < shown.length ? full.findIndex((t) => t.id === shown[destination.index].id) : full.length;

    onMove(draggableId, toStatus, index);
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {TASK_STATUSES.map((status) => {
          const list = visible(columns[status.key]);
          return (
            <section key={status.key} className="flex min-h-[180px] flex-col rounded-xl bg-slate-100/70 p-2.5" aria-label={status.label}>
              <header className="flex items-center justify-between px-1.5 pb-2.5 pt-1">
                <div className="flex items-center gap-2">
                  <span className={cn('h-2 w-2 rounded-full', status.dot)} />
                  <h3 className="text-sm font-semibold text-slate-700">{status.label}</h3>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500 ring-1 ring-inset ring-slate-200">{list.length}</span>
                </div>
                {canEdit && (
                  <button type="button" className="btn-icon !h-7 !w-7" onClick={() => onAdd(status.key)} aria-label={`Add task to ${status.label}`}>
                    <Plus className="h-4 w-4" />
                  </button>
                )}
              </header>

              <Droppable droppableId={status.key}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={cn('flex-1 space-y-2.5 rounded-lg p-1 transition-colors', snapshot.isDraggingOver && 'bg-brand-50/80 ring-1 ring-inset ring-brand-200')}
                  >
                    {list.map((task, index) => (
                      <Draggable key={task.id} draggableId={task.id} index={index} isDragDisabled={!canEdit}>
                        {(drag, dragSnapshot) => (
                          <TaskCard
                            task={task}
                            dragging={dragSnapshot.isDragging}
                            innerRef={drag.innerRef}
                            draggableProps={drag.draggableProps}
                            dragHandleProps={drag.dragHandleProps}
                            onOpen={onOpen}
                          />
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                    {list.length === 0 && !snapshot.isDraggingOver && (
                      <p className="px-2 py-6 text-center text-xs text-slate-400">
                        {priorityFilter === 'ALL' ? 'No tasks here' : 'No tasks match this filter'}
                      </p>
                    )}
                  </div>
                )}
              </Droppable>
            </section>
          );
        })}
      </div>
    </DragDropContext>
  );
}
