// A minimal in-memory mock of the Prisma Client, implementing only what
// this app's route handlers actually call, so real route logic can be
// exercised without a live database or the (network-blocked) Prisma engine.

type Row = Record<string, any>;
type Tables = Record<string, Row[]>;

// Relation map: modelName -> { fieldName -> { target, fk, many } }
// fk is the foreign-key field on the "one" side. Only relations actually
// used by the routes under test need to be declared here.
const RELATIONS: Record<string, Record<string, { target: string; fk: string; many?: boolean; back?: boolean }>> = {
  submission: {
    assessment: { target: "assessment", fk: "assessmentId" },
    student: { target: "student", fk: "studentId" },
    gradedBy: { target: "teacher", fk: "gradedById" },
  },
  assessment: {
    subject: { target: "subject", fk: "subjectId" },
    section: { target: "section", fk: "sectionId" },
    createdBy: { target: "teacher", fk: "createdById" },
    submissions: { target: "submission", fk: "assessmentId", many: true },
  },
  teacher: {
    subjectAssignments: { target: "teacherSubjectAssignment", fk: "teacherId", many: true },
    user: { target: "user", fk: "userId" },
  },
  teacherSubjectAssignment: {
    subject: { target: "subject", fk: "subjectId" },
    section: { target: "section", fk: "sectionId" },
    teacher: { target: "teacher", fk: "teacherId" },
  },
  student: {
    section: { target: "section", fk: "sectionId" },
    user: { target: "user", fk: "userId" },
    admission: { target: "admission", fk: "admissionId" },
    attendanceRecords: { target: "attendance", fk: "studentId", many: true },
    parentLinks: { target: "parentStudentLink", fk: "studentId", many: true },
  },
  section: {
    class: { target: "class", fk: "classId" },
  },
  admission: {
    // back-relation: the Student row holds admissionId pointing back here
    student: { target: "student", fk: "admissionId", back: true },
  },
  user: {
    // back-relations: fk (userId) lives on the target row, not on User
    superAdmin: { target: "superAdmin", fk: "userId", back: true },
    admin: { target: "admin", fk: "userId", back: true },
    teacher: { target: "teacher", fk: "userId", back: true },
    student: { target: "student", fk: "userId", back: true },
    parent: { target: "parent", fk: "userId", back: true },
  },
  parent: {
    studentLinks: { target: "parentStudentLink", fk: "parentId", many: true },
  },
  parentStudentLink: {
    student: { target: "student", fk: "studentId" },
    parent: { target: "parent", fk: "parentId" },
  },
  feeVoucher: {
    student: { target: "student", fk: "studentId" },
    feeStructure: { target: "feeStructure", fk: "feeStructureId" },
  },
  chatThread: {
    participants: { target: "chatThreadParticipant", fk: "threadId", many: true },
    messages: { target: "message", fk: "threadId", many: true },
  },
  timetableEntry: {
    section: { target: "section", fk: "sectionId" },
    subject: { target: "subject", fk: "subjectId" },
  },
  gradeHistory: {
    submission: { target: "submission", fk: "submissionId" },
  },
};

function matches(row: Row, where: Row, modelName?: string, tables?: Tables): boolean {
  return Object.entries(where).every(([k, v]) => {
    // Logical operators: AND/OR/NOT can each be a single where-object or an
    // array of them, per Prisma's query API.
    if (k === "AND") {
      const clauses = Array.isArray(v) ? v : [v];
      return clauses.every((clause) => matches(row, clause, modelName, tables));
    }
    if (k === "OR") {
      const clauses = Array.isArray(v) ? v : [v];
      return clauses.some((clause) => matches(row, clause, modelName, tables));
    }
    if (k === "NOT") {
      const clauses = Array.isArray(v) ? v : [v];
      return !clauses.some((clause) => matches(row, clause, modelName, tables));
    }

    // Relation filter, e.g. { student: { sectionId: { in: [...] } } } —
    // valid, common Prisma syntax for filtering through a to-one relation.
    if (modelName && tables && RELATIONS[modelName]?.[k] && v && typeof v === "object") {
      const relation = RELATIONS[modelName][k];
      const targetRows = tables[relation.target] ?? [];
      if (relation.many) {
        const related = targetRows.filter((t) => t[relation.fk] === row.id);
        // Many-relations are filtered via Prisma's some/every/none quantifiers.
        if ("some" in v) return related.some((t) => matches(t, (v as any).some, relation.target, tables));
        if ("every" in v) return related.every((t) => matches(t, (v as any).every, relation.target, tables));
        if ("none" in v) return !related.some((t) => matches(t, (v as any).none, relation.target, tables));
        return related.some((t) => matches(t, v, relation.target, tables));
      }
      const fkVal = relation.back ? row.id : row[relation.fk];
      const fkField = relation.back ? relation.fk : "id";
      const related = targetRows.find((t) => t[fkField] === fkVal);
      return related ? matches(related, v, relation.target, tables) : false;
    }

    if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) {
      if ("in" in v) return (v as any).in.includes(row[k]);
      if ("notIn" in v) return !(v as any).notIn.includes(row[k]);
      const ops = ["gte", "lte", "gt", "lt"];
      if (ops.some((op) => op in v)) {
        const rowVal = row[k] instanceof Date ? row[k].getTime() : row[k];
        return Object.entries(v).every(([op, bound]: [string, any]) => {
          const boundVal = bound instanceof Date ? bound.getTime() : bound;
          if (op === "gte") return rowVal >= boundVal;
          if (op === "lte") return rowVal <= boundVal;
          if (op === "gt") return rowVal > boundVal;
          if (op === "lt") return rowVal < boundVal;
          return true;
        });
      }
      return JSON.stringify(row[k]) === JSON.stringify(v);
    }
    if (v instanceof Date && row[k] instanceof Date) return row[k].getTime() === v.getTime();
    return row[k] === v;
  });
}

function resolveInclude(tables: Tables, modelName: string, row: Row, include: Row): Row {
  const relations = RELATIONS[modelName];
  if (!relations) return row;
  const result: Row = { ...row };

  for (const [field, spec] of Object.entries(include)) {
    if (!spec) continue;
    const relation = relations[field];
    if (!relation) continue;

    const targetRows = tables[relation.target] ?? [];
    const nestedInclude =
      typeof spec === "object" && spec !== null && "include" in (spec as any) ? (spec as any).include : undefined;
    const nestedSelect =
      typeof spec === "object" && spec !== null && "select" in (spec as any) ? (spec as any).select : undefined;

    const project = (r: Row): Row => {
      let out = nestedInclude ? resolveInclude(tables, relation.target, r, nestedInclude) : { ...r };
      if (nestedSelect) {
        const picked: Row = {};
        for (const k of Object.keys(nestedSelect)) picked[k] = out[k];
        out = picked;
      }
      return out;
    };

    const nestedWhere =
      typeof spec === "object" && spec !== null && "where" in (spec as any) ? (spec as any).where : undefined;

    if (relation.many) {
      let matched = targetRows.filter((t) => t[relation.fk] === row.id);
      if (nestedWhere) matched = matched.filter((t) => matches(t, nestedWhere, relation.target, tables));
      result[field] = matched.map(project);
    } else if (relation.back) {
      const target = targetRows.find((t) => t[relation.fk] === row.id);
      result[field] = target ? project(target) : null;
    } else {
      const target = targetRows.find((t) => t.id === row[relation.fk]);
      result[field] = target ? project(target) : null;
    }
  }

  return result;
}

// Mirrors this app's Prisma schema `@default(...)` values. Real Prisma
// applies these automatically when a field is omitted from `data`; this
// mock has no schema awareness, so it needs to replicate that behavior
// explicitly for fields the app relies on being auto-filled.
const DEFAULTS: Record<string, Row> = {
  user: { status: "ACTIVE" },
  student: { status: "ACTIVE" },
  teacher: { status: "ACTIVE" },
  submission: { status: "NOT_SUBMITTED" },
  admission: { stage: "ENQUIRY" },
  inquiry: { status: "NEW" },
  feeVoucher: { amountPaid: 0, status: "UNPAID" },
  syllabusItem: { isCompleted: false },
  section: {},
};

function splitNestedWrites(modelName: string, data: Row): { flat: Row; nested: Row } {
  const relations = RELATIONS[modelName] ?? {};
  const flat: Row = {};
  const nested: Row = {};
  for (const [k, v] of Object.entries(data)) {
    if (relations[k] && v && typeof v === "object" && ("create" in v || "connect" in v)) {
      nested[k] = v;
    } else {
      flat[k] = v;
    }
  }
  return { flat, nested };
}

function makeModel(name: string, tables: Tables, nextId: () => string) {
  const rows = () => {
    if (!tables[name]) tables[name] = [];
    return tables[name];
  };

  return {
    findUnique: async ({ where, include }: any) => {
      const [key, val] = Object.entries(where)[0];
      const row =
        val && typeof val === "object"
          ? rows().find((r) => Object.entries(val).every(([k, v]) => r[k] === v))
          : rows().find((r) => r[key] === val);
      if (!row) return null;
      return include ? resolveInclude(tables, name, row, include) : row;
    },
    findFirst: async ({ where = {}, include }: any = {}) => {
      const row = rows().find((r) => matches(r, where, name, tables));
      if (!row) return null;
      return include ? resolveInclude(tables, name, row, include) : row;
    },
    findMany: async ({ where = {}, include }: any = {}) => {
      const found = rows().filter((r) => matches(r, where, name, tables));
      return include ? found.map((r) => resolveInclude(tables, name, r, include)) : found;
    },
    count: async ({ where = {} }: any = {}) => rows().filter((r) => matches(r, where, name, tables)).length,
    create: async ({ data, include }: any) => {
      const { flat, nested } = splitNestedWrites(name, data);
      const row = { id: nextId(), ...(DEFAULTS[name] ?? {}), ...flat };
      rows().push(row);

      // Handle nested `create` writes — either a single object (one-to-one
      // relation) or an array of objects (a many-relation, e.g. a thread's
      // participants: { create: [{ teacherId }, { parentId }] }).
      for (const [field, spec] of Object.entries(nested)) {
        const relation = RELATIONS[name]?.[field];
        if (!relation) continue;
        const nestedCreate = (spec as any).create;
        if (!nestedCreate) continue;
        const creates = Array.isArray(nestedCreate) ? nestedCreate : [nestedCreate];
        if (!tables[relation.target]) tables[relation.target] = [];
        for (const c of creates) {
          const childRow = relation.many || relation.back
            ? { id: nextId(), [relation.fk]: row.id, ...c }
            : { id: nextId(), [relation.fk]: row.id, ...c };
          tables[relation.target].push(childRow);
        }
      }

      return include ? resolveInclude(tables, name, row, include) : row;
    },
    createMany: async ({ data }: any) => {
      const created = data.map((d: Row) => ({ id: nextId(), ...d }));
      rows().push(...created);
      return { count: created.length };
    },
    update: async ({ where, data, include }: any) => {
      const [key, val] = Object.entries(where)[0];
      const row = rows().find((r) => r[key] === val);
      if (!row) throw new Error(`Record not found for update in ${name}`);
      Object.assign(row, data);
      return include ? resolveInclude(tables, name, row, include) : row;
    },
    upsert: async ({ where, update, create }: any) => {
      const [key, val] = Object.entries(where)[0];
      let row =
        val && typeof val === "object"
          ? rows().find((r) => matches(r, val, name, tables))
          : rows().find((r) => r[key] === val);
      if (row) {
        Object.assign(row, update);
        return row;
      }
      const newRow: Row = { id: nextId(), ...create };
      rows().push(newRow);
      return newRow;
    },
    delete: async ({ where }: any) => {
      const idx = rows().findIndex((r) => r.id === where.id);
      if (idx === -1) throw new Error(`Record not found for delete in ${name}`);
      return rows().splice(idx, 1)[0];
    },
    deleteMany: async ({ where = {} }: any = {}) => {
      const toDelete = rows().filter((r) => matches(r, where, name, tables));
      const remaining = rows().filter((r) => !matches(r, where, name, tables));
      tables[name] = remaining;
      return { count: toDelete.length };
    },
  };
}

export function createMockPrisma() {
  const tables: Tables = {};
  let idCounter = 0;
  const nextId = () => `id_${++idCounter}`;

  const modelNames = [
    "user", "superAdmin", "admin", "session", "class", "section", "subject",
    "teacherSubjectAssignment", "teacher", "student", "parent",
    "parentStudentLink", "admission", "attendance", "staffAttendance",
    "timetableEntry", "syllabusItem", "homework", "assessment", "submission",
    "gradeHistory", "feeStructure", "feeVoucher", "payment", "chatThread",
    "chatThreadParticipant", "message", "notification", "auditLog", "inquiry",
  ];

  const client: any = {};
  for (const m of modelNames) {
    tables[m] = [];
    client[m] = makeModel(m, tables, nextId);
  }

  // $transaction supports both the array form and the callback form used
  // throughout this app's routes.
  client.$transaction = async (arg: any) => {
    if (typeof arg === "function") return arg(client);
    return Promise.all(arg);
  };

  client.__store = tables; // expose for test assertions
  return client;
}
