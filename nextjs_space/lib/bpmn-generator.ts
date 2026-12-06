import { ProcessState, TaskState } from './types';

// ============================================
// Layout Constants
// ============================================
const L = {
  POOL_X: 160,
  POOL_Y: 80,
  PARTICIPANT_BAND: 30,  // Width of pool name band (left vertical strip)
  LANE_BAND: 30,         // Width of lane name band (inside pool)
  H_PAD: 20,             // Horizontal padding before first element in lane
  V_PAD: 25,             // Vertical padding inside each lane
  EVENT_W: 36,
  EVENT_H: 36,
  TASK_W: 120,
  TASK_H: 80,
  H_GAP: 50,             // Gap between elements horizontally
  R_PAD: 40,             // Right padding after last element
  STAIR_SPAN: 3,         // Lanes per staircase group (zigzag): lane content starts below prev lane's end
  CHANNEL_Y: 30,         // Distance above the target event top used to route cross-lane edges
} as const;

// x where lane content area begins
const CONTENT_X = L.POOL_X + L.PARTICIPANT_BAND + L.LANE_BAND;
// Height of each lane (single row)
const LANE_H = L.TASK_H + 2 * L.V_PAD;

// ============================================
// Public Types
// ============================================

export interface BpmnTaskMeta {
  taskId: string;
  phaseId: string;
  activityId?: string;
  bpmnElementId: string;
}

export interface BpmnGeneratorResult {
  xml: string;
  taskMeta: BpmnTaskMeta[];
}

interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

// ============================================
// Helpers
// ============================================

export function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9]/g, '_');
}

export function escapeXml(str: string): string {
  return (str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getBpmnTaskType(type: TaskState['type']): string {
  switch (type) {
    case 'export-excel':
      return 'serviceTask';
    case 'check':
    case 'multicheck':
      return 'manualTask';
    default:
      return 'userTask';
  }
}

// ============================================
// Main Generator
// ============================================

export function generateBpmnXml(process: ProcessState): BpmnGeneratorResult {
  const taskMeta: BpmnTaskMeta[] = [];
  const boundsMap = new Map<string, Bounds>();

  // Collect and sort tasks per phase (flatten activities).
  // Tasks are ordered by (activity order, task order) so tasks from different
  // activities never interleave; direct phase.tasks go last.
  interface PhaseEntry {
    task: TaskState;
    activityId?: string;
    bpmnId: string;
  }

  // Unique BPMN element ids per emitted element — two ids that sanitize to the
  // same base (e.g. "task-1" and "task_1") must not collide or their DI bounds
  // would overwrite each other and the XML would contain duplicate ids.
  const idCounts = new Map<string, number>();
  const uniqueId = (base: string): string => {
    const n = idCounts.get(base) ?? 0;
    idCounts.set(base, n + 1);
    return n === 0 ? base : `${base}_${n + 1}`;
  };

  // Keyed by unique phase key (not raw phase.id — it may repeat across phases)
  const phaseTasksMap = new Map<string, PhaseEntry[]>();
  // Unique key per phase occurrence — Lane_/Start_/End_ ids derive from it
  const phaseKeyMap = new Map<number, string>();

  for (let i = 0; i < process.phases.length; i++) {
    const phase = process.phases[i];
    phaseKeyMap.set(i, uniqueId(sanitizeId(phase.id)));

    interface RawEntry {
      task: TaskState;
      activityId?: string;
      activityOrder: number;
    }
    const raw: RawEntry[] = [];

    if (phase.activities && phase.activities.length > 0) {
      for (const act of phase.activities) {
        for (const task of act.tasks) {
          raw.push({ task, activityId: act.id, activityOrder: act.order ?? 0 });
        }
      }
    }
    for (const task of phase.tasks ?? []) {
      raw.push({ task, activityOrder: Number.MAX_SAFE_INTEGER });
    }

    raw.sort((a, b) =>
      a.activityOrder - b.activityOrder || (a.task.order ?? 0) - (b.task.order ?? 0)
    );

    phaseTasksMap.set(
      phaseKeyMap.get(i)!,
      raw.map((e) => ({
        task: e.task,
        activityId: e.activityId,
        bpmnId: uniqueId(`Task_${sanitizeId(e.task.id)}`),
      }))
    );
  }

  // ============================================
  // Staircase (zigzag) layout — lane i%STAIR_SPAN==0 starts at the left
  // margin; the other lanes start directly below the previous lane's end
  // event, so the End_i → Start_{i+1} edge is a clean vertical drop.
  // ============================================
  const poolHeight = process.phases.length * LANE_H;

  interface LaneLayout {
    key: string;
    laneId: string;
    startId: string;
    endId: string;
    laneTop: number;
  }

  const laneLayouts: LaneLayout[] = [];
  let currentY = L.POOL_Y;
  let prevEndX = 0;
  let contentRight = CONTENT_X + L.H_PAD;

  for (let i = 0; i < process.phases.length; i++) {
    const key = phaseKeyMap.get(i)!;
    const laneId = `Lane_${key}`;
    const startId = `Start_${key}`;
    const endId = `End_${key}`;
    const entries = phaseTasksMap.get(key) ?? [];

    const startX = i % L.STAIR_SPAN === 0 ? CONTENT_X + L.H_PAD : prevEndX;
    const eventY = currentY + (LANE_H - L.EVENT_H) / 2;
    const taskY = currentY + (LANE_H - L.TASK_H) / 2;

    boundsMap.set(startId, { x: startX, y: eventY, w: L.EVENT_W, h: L.EVENT_H });

    for (let j = 0; j < entries.length; j++) {
      boundsMap.set(entries[j].bpmnId, {
        x: startX + L.EVENT_W + L.H_GAP + j * (L.TASK_W + L.H_GAP),
        y: taskY,
        w: L.TASK_W,
        h: L.TASK_H,
      });
    }

    const endX = startX + L.EVENT_W + L.H_GAP + entries.length * (L.TASK_W + L.H_GAP);
    boundsMap.set(endId, { x: endX, y: eventY, w: L.EVENT_W, h: L.EVENT_H });

    laneLayouts.push({ key, laneId, startId, endId, laneTop: currentY });
    prevEndX = endX;
    contentRight = Math.max(contentRight, endX + L.EVENT_W);
    currentY += LANE_H;
  }

  const poolWidth = L.PARTICIPANT_BAND + L.LANE_BAND + (contentRight - CONTENT_X) + L.R_PAD;

  boundsMap.set('Pool_1', {
    x: L.POOL_X,
    y: L.POOL_Y,
    w: poolWidth,
    h: poolHeight,
  });

  for (const { laneId, laneTop } of laneLayouts) {
    boundsMap.set(laneId, {
      x: L.POOL_X + L.PARTICIPANT_BAND,
      y: laneTop,
      w: poolWidth - L.PARTICIPANT_BAND,
      h: LANE_H,
    });
  }

  // ============================================
  // XML assembly
  // ============================================
  const laneSetLines: string[] = [];
  const elementLines: string[] = [];
  const flowLines: string[] = [];
  const diShapes: string[] = [];
  const diEdges: string[] = [];

  let flowCounter = 0;
  const nextFlowId = () => `Flow_${++flowCounter}`;

  const pushEdge = (flowId: string, points: Array<[number, number]>): void => {
    const wps = points
      .map(([x, y]) => `        <di:waypoint x="${Math.round(x)}" y="${Math.round(y)}"/>`)
      .join('\n');
    diEdges.push(
      `      <bpmndi:BPMNEdge id="${flowId}_di" bpmnElement="${flowId}">\n` +
        `${wps}\n` +
        `      </bpmndi:BPMNEdge>`
    );
  };

  // Same-lane edge: straight line right-center → left-center
  const addEdge = (sourceId: string, targetId: string): void => {
    const flowId = nextFlowId();
    flowLines.push(
      `    <bpmn:sequenceFlow id="${flowId}" sourceRef="${sourceId}" targetRef="${targetId}"/>`
    );

    const src = boundsMap.get(sourceId);
    const tgt = boundsMap.get(targetId);
    if (!src || !tgt) return;

    pushEdge(flowId, [
      [src.x + src.w, src.y + src.h / 2],
      [tgt.x, tgt.y + tgt.h / 2],
    ]);
  };

  // Cross-lane edge (End_i → Start_{i+1}): orthogonal route — exit bottom of the
  // source event, run through the target lane's empty top padding band and enter
  // the top of the target event. Never crosses a flow element.
  const addCrossLaneEdge = (sourceId: string, targetId: string): void => {
    const flowId = nextFlowId();
    flowLines.push(
      `    <bpmn:sequenceFlow id="${flowId}" sourceRef="${sourceId}" targetRef="${targetId}"/>`
    );

    const src = boundsMap.get(sourceId);
    const tgt = boundsMap.get(targetId);
    if (!src || !tgt) return;

    const sx = src.x + src.w / 2;
    const sy = src.y + src.h;
    const tx = tgt.x + tgt.w / 2;
    const ty = tgt.y;

    if (sx === tx) {
      pushEdge(flowId, [
        [sx, sy],
        [tx, ty],
      ]);
    } else {
      const channelY = ty - L.CHANNEL_Y;
      pushEdge(flowId, [
        [sx, sy],
        [sx, channelY],
        [tx, channelY],
        [tx, ty],
      ]);
    }
  };

  const shapeXml = (id: string, bpmnEl: string, extra = ''): string => {
    const b = boundsMap.get(id);
    if (!b) return '';
    return (
      `      <bpmndi:BPMNShape id="${id}_di" bpmnElement="${bpmnEl}"${extra}>\n` +
      `        <dc:Bounds x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/>\n` +
      `      </bpmndi:BPMNShape>`
    );
  };

  // Pool shape (participant)
  diShapes.push(shapeXml('Pool_1', 'Participant_1', ' isHorizontal="true"'));

  for (let i = 0; i < process.phases.length; i++) {
    const phase = process.phases[i];
    const { laneId, startId, endId, key } = laneLayouts[i];
    const entries = phaseTasksMap.get(key) ?? [];

    // Lane logical
    const refs = [
      startId,
      ...entries.map((e) => e.bpmnId),
      endId,
    ];
    laneSetLines.push(
      `      <bpmn:lane id="${laneId}" name="${escapeXml(phase.name)}">\n` +
        refs.map((r) => `        <bpmn:flowNodeRef>${r}</bpmn:flowNodeRef>`).join('\n') +
        `\n      </bpmn:lane>`
    );

    // Start / end events — nameless: the lane already displays the phase name
    elementLines.push(`    <bpmn:startEvent id="${startId}"/>`);
    elementLines.push(`    <bpmn:endEvent id="${endId}"/>`);

    // Task elements
    for (const { task, activityId, bpmnId } of entries) {
      const bpmnType = getBpmnTaskType(task.type);
      elementLines.push(
        `    <bpmn:${bpmnType} id="${bpmnId}" name="${escapeXml(task.name)}"/>`
      );
      taskMeta.push({ taskId: task.id, phaseId: phase.id, activityId, bpmnElementId: bpmnId });
    }

    // Sequence flows: Start → T1 → T2 → ... → Tn → End
    if (entries.length === 0) {
      addEdge(startId, endId);
    } else {
      addEdge(startId, entries[0].bpmnId);
      for (let j = 1; j < entries.length; j++) {
        addEdge(entries[j - 1].bpmnId, entries[j].bpmnId);
      }
      addEdge(entries[entries.length - 1].bpmnId, endId);
    }

    // Phase connections: End_Pi → Start_P(i+1) — orthogonal cross-lane route
    if (i < process.phases.length - 1) {
      addCrossLaneEdge(endId, laneLayouts[i + 1].startId);
    }

    // DI shapes
    diShapes.push(shapeXml(laneId, laneId, ' isHorizontal="true"'));
    diShapes.push(shapeXml(startId, startId));
    for (const { bpmnId } of entries) {
      diShapes.push(shapeXml(bpmnId, bpmnId));
    }
    diShapes.push(shapeXml(endId, endId));
  }

  const processId = `Process_${sanitizeId(process.id)}`;
  const processName = escapeXml(process.name);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions
  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  id="Definitions_1"
  targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:collaboration id="Collaboration_1">
    <bpmn:participant id="Participant_1" name="${processName}" processRef="${processId}"/>
  </bpmn:collaboration>
  <bpmn:process id="${processId}" name="${processName}" isExecutable="false">
    <bpmn:laneSet id="LaneSet_1">
${laneSetLines.join('\n')}
    </bpmn:laneSet>
${elementLines.join('\n')}
${flowLines.join('\n')}
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Collaboration_1">
${diShapes.join('\n')}
${diEdges.join('\n')}
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

  return { xml, taskMeta };
}
