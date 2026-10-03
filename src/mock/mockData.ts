import { FolderItem, FileItem, StorageInfo } from '../types/drive';

export const INITIAL_FOLDERS: FolderItem[] = [
  {
    id: 'folder-college',
    name: 'College',
    itemCount: 14,
    color: '#3b82f6', // blue
    updatedAt: 'May 12, 2026',
    isStarred: true,
  },
  {
    id: 'folder-projects',
    name: 'Projects',
    itemCount: 8,
    color: '#10b981', // emerald
    updatedAt: 'Apr 28, 2026',
    isStarred: false,
  },
  {
    id: 'folder-documents',
    name: 'Documents',
    itemCount: 22,
    color: '#8b5cf6', // purple
    updatedAt: 'Jun 04, 2026',
    isStarred: false,
  },
  {
    id: 'folder-photos',
    name: 'Photos',
    itemCount: 45,
    color: '#f59e0b', // amber
    updatedAt: 'Jul 19, 2026',
    isStarred: true,
  },
];

export const INITIAL_FILES: FileItem[] = [
  {
    id: 'file-dbms-notes',
    name: 'DBMS Notes.pdf',
    extension: 'pdf',
    size: 4718592, // ~4.5 MB
    formattedSize: '4.5 MB',
    updatedAt: 'Jun 15, 2026',
    isStarred: true,
    owner: {
      name: 'Alex Morgan',
      email: 'alex.morgan@drivex.io',
    },
  },
  {
    id: 'file-resume',
    name: 'Resume.pdf',
    extension: 'pdf',
    size: 1258291, // ~1.2 MB
    formattedSize: '1.2 MB',
    updatedAt: 'Aug 02, 2026',
    isStarred: true,
    owner: {
      name: 'Alex Morgan',
      email: 'alex.morgan@drivex.io',
    },
  },
  {
    id: 'file-project-report',
    name: 'Project Report.docx',
    extension: 'docx',
    size: 3250585, // ~3.1 MB
    formattedSize: '3.1 MB',
    updatedAt: 'Jul 22, 2026',
    isStarred: false,
    owner: {
      name: 'Alex Morgan',
      email: 'alex.morgan@drivex.io',
    },
  },
  {
    id: 'file-java-practice',
    name: 'Java Practice.java',
    extension: 'java',
    size: 18432, // ~18 KB
    formattedSize: '18 KB',
    updatedAt: 'Sep 10, 2026',
    isStarred: false,
    owner: {
      name: 'Alex Morgan',
      email: 'alex.morgan@drivex.io',
    },
  },
  {
    id: 'file-presentation',
    name: 'Presentation.pptx',
    extension: 'pptx',
    size: 15938355, // ~15.2 MB
    formattedSize: '15.2 MB',
    updatedAt: 'Sep 25, 2026',
    isStarred: true,
    owner: {
      name: 'Alex Morgan',
      email: 'alex.morgan@drivex.io',
    },
  },
];

export const MOCK_STORAGE: StorageInfo = {
  usedBytes: 7301444403, // ~6.8 GB
  totalBytes: 10737418240, // 10 GB
  formattedUsed: '6.8 GB',
  formattedTotal: '10 GB',
  percentage: 68,
};

export const MOCK_USER = {
  name: 'Alex Morgan',
  email: 'alex.morgan@drivex.io',
  avatarInitial: 'A',
  plan: 'DriveX Personal Free',
};
