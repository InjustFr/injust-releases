export interface SpTask {
    id: string;
    title: string;
    notes?: string;
    isDone: boolean;
    projectId: string | null;
    tagIds: string[];
    parentId?: string | null;
    subTaskIds: string[];
    timeSpent: number;
    doneOn?: number | null;
    dueDay?: string | null;
    dueWithTime?: number | null;
    created: number;
    updated?: number;
}

export interface SpProject {
    id: string;
    title: string;
}

export interface SpTag {
    id: string;
    title: string;
}

export interface SpNewTask {
    title: string;
    projectId: string;
    tagIds: string[];
}

export type SpTaskChanges = Partial<Pick<SpTask, 'title' | 'notes' | 'isDone' | 'tagIds' | 'dueDay' | 'dueWithTime'>>;

export interface SpApi {
    getTasks(): Promise<SpTask[]>;
    getArchivedTasks(): Promise<SpTask[]>;
    addTask(data: SpNewTask): Promise<string>;
    updateTask(id: string, changes: SpTaskChanges): Promise<void>;
    deleteTask(id: string): Promise<void>;
    getAllProjects(): Promise<SpProject[]>;
    addProject(data: { title: string }): Promise<string>;
    getAllTags(): Promise<SpTag[]>;
    addTag(data: { title: string }): Promise<string>;
}

export interface FileStamp {
    size: number;
    mtimeMs: number;
}

export interface FilePort {
    statFeed(): Promise<FileStamp | null>;
    readFeed(): Promise<string | null>;
    writeJournal(text: string): Promise<void>;
}

export interface UiPort {
    snack(message: string): void;
    askSkip(title: string): Promise<boolean>;
}
