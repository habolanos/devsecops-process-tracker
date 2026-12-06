import { describe, it, expect } from 'vitest';
import {
  generateBpmnXml,
  sanitizeId,
  escapeXml,
  getBpmnTaskType,
  BpmnGeneratorResult,
} from '@/lib/bpmn-generator';
import { ProcessState } from '@/lib/types';

// ============================================
// Test Fixtures
// ============================================

const makeTask = (id: string, name: string, order = 1, type: 'standard' | 'check' | 'multicheck' | 'export-excel' | 'dynamic-list' | 'detail-list' | 'form' = 'standard') => ({
  id,
  name,
  description: '',
  order,
  type,
  checkItems: [],
  references: [],
  evidenceConfig: { type: 'none' as const, required: false },
  dependencies: [],
  completed: false,
  completedAt: undefined,
  evidence: { images: [] },
  isBlocked: false,
  dynamicLinks: [],
});

const makeProcess = (overrides: Partial<ProcessState> = {}): ProcessState => ({
  id: 'proc-1',
  name: 'Test Process',
  description: 'Test',
  version: '1.0.0',
  loadedAt: '2024-01-01T00:00:00Z',
  progress: 0,
  phases: [],
  subprocesses: [],
  variableDefinitions: [],
  capturedVariables: {},
  timeTracking: { status: 'idle', sessions: [], totalActiveTime: 0 },
  ...overrides,
});

// ============================================
// sanitizeId
// ============================================
describe('sanitizeId', () => {
  it('replaces non-alphanumeric characters with underscore', () => {
    expect(sanitizeId('phase-1')).toBe('phase_1');
    expect(sanitizeId('task.id.2')).toBe('task_id_2');
    expect(sanitizeId('id with spaces')).toBe('id_with_spaces');
  });

  it('keeps alphanumeric and underscore unchanged', () => {
    expect(sanitizeId('phaseOne')).toBe('phaseOne');
    expect(sanitizeId('task_123')).toBe('task_123');
  });
});

// ============================================
// escapeXml
// ============================================
describe('escapeXml', () => {
  it('escapes all XML special characters', () => {
    expect(escapeXml('a & b')).toBe('a &amp; b');
    expect(escapeXml('<tag>')).toBe('&lt;tag&gt;');
    expect(escapeXml('"quoted"')).toBe('&quot;quoted&quot;');
    expect(escapeXml("it's")).toBe('it&apos;s');
  });

  it('handles empty string', () => {
    expect(escapeXml('')).toBe('');
  });

  it('handles undefined/null gracefully', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(escapeXml(undefined as any)).toBe('');
  });

  it('leaves plain strings unchanged', () => {
    expect(escapeXml('Hello World 123')).toBe('Hello World 123');
  });
});

// ============================================
// getBpmnTaskType
// ============================================
describe('getBpmnTaskType', () => {
  it('maps export-excel to serviceTask', () => {
    expect(getBpmnTaskType('export-excel')).toBe('serviceTask');
  });

  it('maps check to manualTask', () => {
    expect(getBpmnTaskType('check')).toBe('manualTask');
  });

  it('maps multicheck to manualTask', () => {
    expect(getBpmnTaskType('multicheck')).toBe('manualTask');
  });

  it('maps standard to userTask', () => {
    expect(getBpmnTaskType('standard')).toBe('userTask');
  });

  it('maps dynamic-list to userTask', () => {
    expect(getBpmnTaskType('dynamic-list')).toBe('userTask');
  });

  it('maps detail-list to userTask', () => {
    expect(getBpmnTaskType('detail-list')).toBe('userTask');
  });

  it('maps form to userTask', () => {
    expect(getBpmnTaskType('form')).toBe('userTask');
  });
});

// ============================================
// generateBpmnXml — structure
// ============================================
describe('generateBpmnXml', () => {
  describe('XML structure', () => {
    it('returns xml string and taskMeta array', () => {
      const result: BpmnGeneratorResult = generateBpmnXml(makeProcess());
      expect(result).toHaveProperty('xml');
      expect(result).toHaveProperty('taskMeta');
      expect(typeof result.xml).toBe('string');
      expect(Array.isArray(result.taskMeta)).toBe(true);
    });

    it('generates valid XML declaration', () => {
      const { xml } = generateBpmnXml(makeProcess());
      expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    });

    it('includes BPMN namespace declarations', () => {
      const { xml } = generateBpmnXml(makeProcess());
      expect(xml).toContain('xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"');
      expect(xml).toContain('xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"');
      expect(xml).toContain('xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"');
      expect(xml).toContain('xmlns:di="http://www.omg.org/spec/DD/20100524/DI"');
    });

    it('includes collaboration and participant', () => {
      const { xml } = generateBpmnXml(makeProcess({ name: 'My Process' }));
      expect(xml).toContain('<bpmn:collaboration id="Collaboration_1">');
      expect(xml).toContain('name="My Process"');
      expect(xml).toContain('bpmnElement="Collaboration_1"');
    });

    it('includes BPMNDiagram section', () => {
      const { xml } = generateBpmnXml(makeProcess());
      expect(xml).toContain('<bpmndi:BPMNDiagram id="BPMNDiagram_1">');
      expect(xml).toContain('<bpmndi:BPMNPlane');
    });
  });

  // ============================================
  // Single phase, no tasks
  // ============================================
  describe('single phase — no tasks', () => {
    const process = makeProcess({
      phases: [{
        id: 'phase-1',
        name: 'Phase One',
        description: '',
        order: 1,
        progress: 0,
        activities: [],
        tasks: [],
        dynamicLinks: [],
      }],
    });

    it('creates lane for the phase', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('Lane_phase_1');
      expect(xml).toContain('name="Phase One"');
    });

    it('creates start and end events', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('<bpmn:startEvent id="Start_phase_1"');
      expect(xml).toContain('<bpmn:endEvent id="End_phase_1"');
    });

    it('connects start to end with a sequence flow', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('sourceRef="Start_phase_1" targetRef="End_phase_1"');
    });

    it('returns empty taskMeta', () => {
      const { taskMeta } = generateBpmnXml(process);
      expect(taskMeta).toHaveLength(0);
    });
  });

  // ============================================
  // Single phase with tasks
  // ============================================
  describe('single phase — with tasks', () => {
    const process = makeProcess({
      phases: [{
        id: 'phase-1',
        name: 'Deployment',
        description: '',
        order: 1,
        progress: 0,
        activities: [],
        tasks: [
          makeTask('task-a', 'Task A', 1),
          makeTask('task-b', 'Task B', 2, 'check'),
          makeTask('task-c', 'Export', 3, 'export-excel'),
        ],
        dynamicLinks: [],
      }],
    });

    it('creates userTask for standard task', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('<bpmn:userTask id="Task_task_a" name="Task A"/>');
    });

    it('creates manualTask for check task', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('<bpmn:manualTask id="Task_task_b" name="Task B"/>');
    });

    it('creates serviceTask for export-excel task', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('<bpmn:serviceTask id="Task_task_c" name="Export"/>');
    });

    it('connects start → task-a → task-b → task-c → end', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('sourceRef="Start_phase_1" targetRef="Task_task_a"');
      expect(xml).toContain('sourceRef="Task_task_a" targetRef="Task_task_b"');
      expect(xml).toContain('sourceRef="Task_task_b" targetRef="Task_task_c"');
      expect(xml).toContain('sourceRef="Task_task_c" targetRef="End_phase_1"');
    });

    it('generates taskMeta with correct fields', () => {
      const { taskMeta } = generateBpmnXml(process);
      expect(taskMeta).toHaveLength(3);
      expect(taskMeta[0]).toMatchObject({ taskId: 'task-a', phaseId: 'phase-1', bpmnElementId: 'Task_task_a' });
      expect(taskMeta[1]).toMatchObject({ taskId: 'task-b', phaseId: 'phase-1', bpmnElementId: 'Task_task_b' });
      expect(taskMeta[2]).toMatchObject({ taskId: 'task-c', phaseId: 'phase-1', bpmnElementId: 'Task_task_c' });
    });

    it('generates BPMNShape with Bounds for each task', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('<bpmndi:BPMNShape id="Task_task_a_di" bpmnElement="Task_task_a">');
      expect(xml).toContain('<dc:Bounds');
    });

    it('generates waypoints for sequence flows', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('<di:waypoint');
    });
  });

  // ============================================
  // Multi-phase process
  // ============================================
  describe('multi-phase process', () => {
    const process = makeProcess({
      phases: [
        {
          id: 'phase-1',
          name: 'Planning',
          description: '',
          order: 1,
          progress: 0,
          activities: [],
          tasks: [makeTask('task-1', 'Plan', 1)],
          dynamicLinks: [],
        },
        {
          id: 'phase-2',
          name: 'Execution',
          description: '',
          order: 2,
          progress: 0,
          activities: [],
          tasks: [makeTask('task-2', 'Execute', 1), makeTask('task-3', 'Verify', 2)],
          dynamicLinks: [],
        },
      ],
    });

    it('creates a lane for each phase', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('id="Lane_phase_1"');
      expect(xml).toContain('id="Lane_phase_2"');
    });

    it('connects End of phase-1 to Start of phase-2', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('sourceRef="End_phase_1" targetRef="Start_phase_2"');
    });

    it('generates taskMeta for all tasks across phases', () => {
      const { taskMeta } = generateBpmnXml(process);
      expect(taskMeta).toHaveLength(3);
      expect(taskMeta.map((m) => m.phaseId)).toEqual(['phase-1', 'phase-2', 'phase-2']);
    });
  });

  // ============================================
  // Phase with activities
  // ============================================
  describe('phase with activities', () => {
    const process = makeProcess({
      phases: [{
        id: 'phase-1',
        name: 'Deploy',
        description: '',
        order: 1,
        progress: 0,
        activities: [
          {
            id: 'act-1',
            name: 'Build',
            description: '',
            order: 1,
            progress: 0,
            tasks: [makeTask('task-build', 'Build App', 1)],
            dynamicLinks: [],
            images: [],
          },
          {
            id: 'act-2',
            name: 'Test',
            description: '',
            order: 2,
            progress: 0,
            tasks: [makeTask('task-test', 'Run Tests', 1)],
            dynamicLinks: [],
            images: [],
          },
        ],
        tasks: [],
        dynamicLinks: [],
      }],
    });

    it('flattens activity tasks into the phase lane', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('Task_task_build');
      expect(xml).toContain('Task_task_test');
    });

    it('taskMeta records activityId for activity tasks', () => {
      const { taskMeta } = generateBpmnXml(process);
      expect(taskMeta).toHaveLength(2);
      expect(taskMeta[0]).toMatchObject({ taskId: 'task-build', activityId: 'act-1' });
      expect(taskMeta[1]).toMatchObject({ taskId: 'task-test', activityId: 'act-2' });
    });

    it('connects tasks sequentially in the lane', () => {
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('sourceRef="Task_task_build" targetRef="Task_task_test"');
    });
  });

  // ============================================
  // XML special characters in names
  // ============================================
  describe('XML character escaping', () => {
    it('escapes special chars in process name', () => {
      const process = makeProcess({ name: 'Process <A> & "B"' });
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('Process &lt;A&gt; &amp; &quot;B&quot;');
    });

    it('escapes special chars in task names', () => {
      const process = makeProcess({
        phases: [{
          id: 'p1', name: 'Phase', description: '', order: 1, progress: 0,
          activities: [], tasks: [makeTask('t1', "Task <'special'>")], dynamicLinks: [],
        }],
      });
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('Task &lt;&apos;special&apos;&gt;');
    });
  });

  // ============================================
  // Task ordering
  // ============================================
  describe('task ordering', () => {
    it('sorts tasks by order property', () => {
      const process = makeProcess({
        phases: [{
          id: 'p1', name: 'Phase', description: '', order: 1, progress: 0,
          activities: [],
          tasks: [
            makeTask('task-z', 'Last', 3),
            makeTask('task-a', 'First', 1),
            makeTask('task-m', 'Middle', 2),
          ],
          dynamicLinks: [],
        }],
      });
      const { xml } = generateBpmnXml(process);
      // First connection should be Start → First
      expect(xml).toContain('sourceRef="Start_p1" targetRef="Task_task_a"');
      // Last connection should be Last → End
      expect(xml).toContain('sourceRef="Task_task_z" targetRef="End_p1"');
    });
  });

  // ============================================
  // Pool / Participant shape
  // ============================================
  describe('pool shape', () => {
    it('generates a Participant shape with isHorizontal', () => {
      const { xml } = generateBpmnXml(makeProcess({
        phases: [{
          id: 'p1', name: 'P', description: '', order: 1, progress: 0,
          activities: [], tasks: [], dynamicLinks: [],
        }],
      }));
      expect(xml).toContain('isHorizontal="true"');
      expect(xml).toContain('bpmnElement="Participant_1"');
    });
  });

  // ============================================
  // Staircase (zigzag) layout — v3.0.x
  // ============================================
  describe('staircase layout', () => {
    const boundsOf = (xml: string, elementId: string) => {
      const re = new RegExp(
        `bpmnElement="${elementId}"[^>]*>\\s*<dc:Bounds x="([\\d.]+)" y="([\\d.]+)" width="([\\d.]+)" height="([\\d.]+)"`,
        'm'
      );
      const m = xml.match(re);
      if (!m) throw new Error(`No bounds for ${elementId}`);
      return { x: +m[1], y: +m[2], w: +m[3], h: +m[4] };
    };

    const makePhase = (id: string, taskIds: string[], order: number) => ({
      id,
      name: id,
      description: '',
      order,
      progress: 0,
      activities: [],
      tasks: taskIds.map((tid, j) => makeTask(tid, tid, j + 1)),
      dynamicLinks: [],
    });

    const fourPhases = makeProcess({
      phases: [
        makePhase('ph-1', ['t-1-1', 't-1-2'], 1),
        makePhase('ph-2', ['t-2-1'], 2),
        makePhase('ph-3', ['t-3-1'], 3),
        makePhase('ph-4', ['t-4-1'], 4),
      ],
    });

    it('starts the next lane directly below the previous lane end event (cascade)', () => {
      const { xml } = generateBpmnXml(fourPhases);
      const end1 = boundsOf(xml, 'End_ph_1');
      const start2 = boundsOf(xml, 'Start_ph_2');
      const end2 = boundsOf(xml, 'End_ph_2');
      const start3 = boundsOf(xml, 'Start_ph_3');

      expect(start2.x).toBe(end1.x);
      expect(start3.x).toBe(end2.x);
      expect(start2.y).toBeGreaterThan(end1.y);
      expect(start3.y).toBeGreaterThan(start2.y);
    });

    it('resets to the left margin after a staircase group of 3 lanes (zigzag)', () => {
      const { xml } = generateBpmnXml(fourPhases);
      const start1 = boundsOf(xml, 'Start_ph_1');
      const start4 = boundsOf(xml, 'Start_ph_4');

      expect(start4.x).toBe(start1.x);
      expect(start4.y).toBeGreaterThan(boundsOf(xml, 'Start_ph_3').y);
    });

    it('widens the pool to contain the rightmost element of any lane', () => {
      const { xml } = generateBpmnXml(fourPhases);
      const pool = boundsOf(xml, 'Participant_1');
      for (const id of ['End_ph_1', 'End_ph_2', 'End_ph_3', 'End_ph_4']) {
        const b = boundsOf(xml, id);
        expect(b.x + b.w).toBeLessThanOrEqual(pool.x + pool.w);
      }
    });

    it('routes the phase transition vertically when lanes are in cascade', () => {
      const { xml } = generateBpmnXml(fourPhases);
      // Flow End_ph_1 → Start_ph_2 must be a vertical drop (same x waypoints)
      const f = xml.match(
        /<bpmn:sequenceFlow id="(Flow_\d+)" sourceRef="End_ph_1" targetRef="Start_ph_2"\/>/
      );
      expect(f).not.toBeNull();
      const edgeXml = xml.match(
        new RegExp(`<bpmndi:BPMNEdge id="${f![1]}_di"[\\s\\S]*?<\\/bpmndi:BPMNEdge>`)
      )![0];
      const wps = [...edgeXml.matchAll(/<di:waypoint x="([\d.]+)" y="([\d.]+)"\/>/g)].map((m) => [
        +m[1], +m[2],
      ]);
      expect(wps).toHaveLength(2);
      expect(wps[0][0]).toBe(wps[1][0]);   // same x → vertical
      expect(wps[0][1]).toBeLessThan(wps[1][1]); // top → bottom
    });

    it('routes group-reset edges orthogonally without crossing elements', () => {
      const { xml } = generateBpmnXml(fourPhases);
      const f = xml.match(
        /<bpmn:sequenceFlow id="(Flow_\d+)" sourceRef="End_ph_3" targetRef="Start_ph_4"\/>/
      );
      expect(f).not.toBeNull();
      const edgeRe = new RegExp(
        `<bpmndi:BPMNEdge id="${f![1]}_di"[\\s\\S]*?<\\/bpmndi:BPMNEdge>`
      );
      const edgeXml = xml.match(edgeRe)![0];
      const wps = [...edgeXml.matchAll(/<di:waypoint x="([\d.]+)" y="([\d.]+)"\/>/g)].map((m) => [
        +m[1], +m[2],
      ]);
      // Dogleg: down → left → down (4 waypoints)
      expect(wps).toHaveLength(4);
      expect(wps[0][0]).toBe(wps[1][0]);          // first segment vertical
      expect(wps[1][1]).toBe(wps[2][1]);          // middle segment horizontal
      expect(wps[2][0]).toBe(wps[3][0]);          // last segment vertical
      // Channel runs above the target lane's elements (inside its top padding)
      const start4 = boundsOf(xml, 'Start_ph_4');
      expect(wps[1][1]).toBeLessThan(start4.y);
    });
  });

  // ============================================
  // Event labels — no redundant phase name
  // ============================================
  describe('event labels', () => {
    it('does not set a name on generated start/end events', () => {
      const process = makeProcess({
        phases: [{
          id: 'phase-1', name: 'Very Long Phase Name', description: '', order: 1, progress: 0,
          activities: [], tasks: [makeTask('t1', 'Task')], dynamicLinks: [],
        }],
      });
      const { xml } = generateBpmnXml(process);
      expect(xml).toContain('<bpmn:startEvent id="Start_phase_1"/>');
      expect(xml).toContain('<bpmn:endEvent id="End_phase_1"/>');
      // lane keeps the phase name instead
      expect(xml).toContain('<bpmn:lane id="Lane_phase_1" name="Very Long Phase Name">');
    });
  });

  // ============================================
  // Activity-aware task ordering
  // ============================================
  describe('activity ordering', () => {
    it('orders tasks by activity order first, then task order', () => {
      const process = makeProcess({
        phases: [{
          id: 'p1', name: 'P', description: '', order: 1, progress: 0,
          activities: [
            {
              id: 'act-late', name: 'Late', description: '', order: 2, progress: 0,
              tasks: [makeTask('t-late-1', 'Late 1', 1)],
              dynamicLinks: [], images: [],
            },
            {
              id: 'act-early', name: 'Early', description: '', order: 1, progress: 0,
              tasks: [makeTask('t-early-1', 'Early 1', 1)],
              dynamicLinks: [], images: [],
            },
          ],
          tasks: [],
          dynamicLinks: [],
        }],
      });
      const { xml, taskMeta } = generateBpmnXml(process);
      // act-early (order 1) must come before act-late (order 2) even though
      // both tasks have order=1 and act-late was declared first
      expect(taskMeta[0].taskId).toBe('t-early-1');
      expect(taskMeta[1].taskId).toBe('t-late-1');
      expect(xml).toContain('sourceRef="Start_p1" targetRef="Task_t_early_1"');
      expect(xml).toContain('sourceRef="Task_t_early_1" targetRef="Task_t_late_1"');
    });
  });

  // ============================================
  // Unique element ids (sanitize collisions)
  // ============================================
  describe('unique element ids', () => {
    it('deduplicates task ids that sanitize to the same base', () => {
      const process = makeProcess({
        phases: [{
          id: 'p1', name: 'P', description: '', order: 1, progress: 0,
          activities: [],
          tasks: [makeTask('task-1', 'Dash'), makeTask('task_1', 'Underscore', 2)],
          dynamicLinks: [],
        }],
      });
      const { xml, taskMeta } = generateBpmnXml(process);
      expect(xml).toContain('id="Task_task_1"');
      expect(xml).toContain('id="Task_task_1_2"');
      // taskMeta maps each task to its own element
      const ids = taskMeta.map((m) => m.bpmnElementId);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('never emits two elements with the same id', () => {
      const process = makeProcess({
        phases: [
          {
            id: 'phase-a', name: 'A', description: '', order: 1, progress: 0,
            activities: [],
            tasks: [makeTask('dup', 'T1'), makeTask('dup', 'T1bis', 2)],
            dynamicLinks: [],
          },
          {
            id: 'phase_a', name: 'A2', description: '', order: 2, progress: 0,
            activities: [], tasks: [], dynamicLinks: [],
          },
        ],
      });
      const { xml } = generateBpmnXml(process);
      const ids = [...xml.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
      expect(dupes).toEqual([]);
    });
  });
});
