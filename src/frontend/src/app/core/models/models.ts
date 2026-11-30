export interface Project {
  id: string;
  name: string;
  description?: string;
  colorHex: string;
  createdAt: string;
  updatedAt: string;
  documentsCount?: number;
  proceduresCount?: number;
}

export interface Category {
  id: string;
  name: string;
  targetType: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Tag {
  id: string;
  name: string;
  createdAt: string;
}

export interface TechDocument {
  id: string;
  title: string;
  contentMarkdown: string;
  categoryId?: string;
  categoryName?: string;
  isFavorite: boolean;
  sourceType: string;
  fileHashSha256?: string;
  originalFileName?: string;
  originalFilePath?: string;
  originalFileSize?: number;
  processingStatus: string;
  processingError?: string;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt: string;
  projectIds: string[];
  tagNames: string[];
}

export interface DocumentAttachment {
  id: string;
  documentId: string;
  fileName: string;
  filePath: string;
  contentType: string;
  fileSize: number;
  createdAt: string;
}

export interface Procedure {
  id: string;
  title: string;
  description?: string;
  prerequisites?: string;
  stepsMarkdown: string;
  codeExamples?: string;
  notes?: string;
  categoryId?: string;
  categoryName?: string;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt: string;
  projectIds: string[];
  tagNames: string[];
}

export interface ProcedureAttachment {
  id: string;
  procedureId: string;
  fileName: string;
  filePath: string;
  contentType: string;
  fileSize: number;
  createdAt: string;
}

export interface Ticket {
  id: string;
  ticketNumber: string;
  jiraUrl?: string;
  notes?: string;
  createdAt: string;
  projectIds: string[];
  documentIds: string[];
}
