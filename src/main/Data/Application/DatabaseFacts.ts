export interface DatabaseFacts {
    path(): string;
    sizeBytes(): number;
    schemaVersion(): number;
}
