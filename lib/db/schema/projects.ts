import {
  pgTable, uuid, varchar, text, date, numeric, integer, timestamp,
  unique, foreignKey, index, check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { organizations } from "./organizations";
import { users } from "./users";

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  projectCode: varchar("project_code", { length: 50 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 30 }).notNull().default("planning"),
  priority: varchar("priority", { length: 20 }).notNull().default("medium"),
  startDate: date("start_date", { mode: "string" }),
  dueDate: date("due_date", { mode: "string" }),
  budget: numeric("budget", { precision: 15, scale: 2 }),
  currencyCode: varchar("currency_code", { length: 3 }).notNull().default("IDR"),
  progress: integer("progress").notNull().default(0),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("projects_org_code_unique").on(t.organizationId, t.projectCode),
  unique("projects_id_org_unique").on(t.id, t.organizationId),
  check("projects_status_check", sql`${t.status} IN ('planning','active','on_hold','completed','cancelled')`),
  check("projects_priority_check", sql`${t.priority} IN ('low','medium','high','urgent')`),
  check("projects_progress_check", sql`${t.progress} BETWEEN 0 AND 100`),
  check("projects_budget_check", sql`${t.budget} IS NULL OR ${t.budget} >= 0`),
  check("projects_dates_check", sql`${t.dueDate} IS NULL OR ${t.startDate} IS NULL OR ${t.dueDate} >= ${t.startDate}`),
  index("idx_projects_org").on(t.organizationId),
  index("idx_projects_org_status").on(t.organizationId, t.status),
  index("idx_projects_org_dates").on(t.organizationId, t.startDate, t.dueDate),
]);

export const projectMembers = pgTable("project_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 30 }).notNull().default("member"),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  foreignKey({ name: "project_members_project_org_fk", columns: [t.projectId, t.organizationId], foreignColumns: [projects.id, projects.organizationId] }).onDelete("cascade"),
  unique("project_members_unique").on(t.projectId, t.userId),
  check("project_members_role_check", sql`${t.role} IN ('manager','member','viewer')`),
  index("idx_project_members_org").on(t.organizationId),
  index("idx_project_members_user").on(t.userId),
  index("idx_project_members_project").on(t.projectId),
]);

export const projectMilestones = pgTable("project_milestones", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  dueDate: date("due_date", { mode: "string" }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  foreignKey({ name: "project_milestones_project_org_fk", columns: [t.projectId, t.organizationId], foreignColumns: [projects.id, projects.organizationId] }).onDelete("cascade"),
  unique("project_milestones_id_org_unique").on(t.id, t.organizationId),
  check("project_milestones_status_check", sql`${t.status} IN ('pending','in_progress','completed','cancelled')`),
  index("idx_project_milestones_project").on(t.organizationId, t.projectId),
  index("idx_project_milestones_due_date").on(t.organizationId, t.dueDate),
]);

export const projectTasks = pgTable("project_tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").notNull(),
  milestoneId: uuid("milestone_id"),
  taskCode: varchar("task_code", { length: 50 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 30 }).notNull().default("todo"),
  priority: varchar("priority", { length: 20 }).notNull().default("medium"),
  assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  startDate: date("start_date", { mode: "string" }),
  dueDate: date("due_date", { mode: "string" }),
  estimatedHours: numeric("estimated_hours", { precision: 8, scale: 2 }),
  actualHours: numeric("actual_hours", { precision: 8, scale: 2 }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  foreignKey({ name: "project_tasks_project_org_fk", columns: [t.projectId, t.organizationId], foreignColumns: [projects.id, projects.organizationId] }).onDelete("cascade"),
  foreignKey({ name: "project_tasks_milestone_org_fk", columns: [t.milestoneId, t.organizationId], foreignColumns: [projectMilestones.id, projectMilestones.organizationId] }).onDelete("set null"),
  unique("project_tasks_org_code_unique").on(t.organizationId, t.taskCode),
  unique("project_tasks_id_org_unique").on(t.id, t.organizationId),
  check("project_tasks_status_check", sql`${t.status} IN ('todo','in_progress','in_review','blocked','completed','cancelled')`),
  check("project_tasks_priority_check", sql`${t.priority} IN ('low','medium','high','urgent')`),
  check("project_tasks_estimated_hours_check", sql`${t.estimatedHours} IS NULL OR ${t.estimatedHours} >= 0`),
  check("project_tasks_actual_hours_check", sql`${t.actualHours} IS NULL OR ${t.actualHours} >= 0`),
  check("project_tasks_dates_check", sql`${t.dueDate} IS NULL OR ${t.startDate} IS NULL OR ${t.dueDate} >= ${t.startDate}`),
  index("idx_project_tasks_project").on(t.organizationId, t.projectId),
  index("idx_project_tasks_assigned").on(t.organizationId, t.assignedTo),
  index("idx_project_tasks_status").on(t.organizationId, t.status),
  index("idx_project_tasks_due_date").on(t.organizationId, t.dueDate),
]);

export const projectTaskComments = pgTable("project_task_comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  taskId: uuid("task_id").notNull(),
  comment: text("comment").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  foreignKey({ name: "project_task_comments_task_org_fk", columns: [t.taskId, t.organizationId], foreignColumns: [projectTasks.id, projectTasks.organizationId] }).onDelete("cascade"),
  check("project_task_comments_content_check", sql`length(trim(${t.comment})) > 0`),
  index("idx_project_task_comments_task").on(t.organizationId, t.taskId),
]);
