import type { CourseMetadata } from '~/types/courseMetadata'
import type { ChatbotCardData } from '~/components/UIUC-Components/chatbots-hub/chatbots.types'

/**
 * Chatbots ("projects") that exist in design mode. Edit freely: add a project
 * here and it shows up in the hub, and /<course_name>/chat works for it.
 */
export interface DesignProject {
  metadata: CourseMetadata
  card: Omit<ChatbotCardData, 'course_name' | 'metadata' | 'userRole'>
  documentCount: number
}

const base: CourseMetadata = {
  is_private: false,
  course_owner: 'owner@illinois.edu',
  course_admins: [],
  approved_emails_list: [],
  example_questions: undefined,
  banner_image_s3: undefined,
  course_intro_message: undefined,
  system_prompt: 'You are a helpful teaching assistant.',
  openai_api_key: undefined,
  disabled_models: undefined,
  project_description: undefined,
  documentsOnly: false,
  disableCitations: false,
  guidedLearning: false,
  systemPromptOnly: false,
  vector_search_rewrite_disabled: false,
  agent_mode_enabled: false,
  allow_logged_in_users: false,
  is_frozen: false,
  tags: [],
  created_at: '2026-08-20T15:00:00Z',
  last_updated_at: '2026-11-28T18:30:00Z',
}

export const PROJECTS: Record<string, DesignProject> = {
  // The Illinois flagship bot behind /chat
  chat: {
    metadata: {
      ...base,
      course_owner: 'illinois-chat@illinois.edu',
      project_description:
        'The official AI chatbot for the University of Illinois.',
      example_questions: [
        'How do I register for spring classes?',
        'Where can I find tutoring for calculus?',
        'What dining halls are open on weekends?',
      ],
    },
    card: {
      title: 'Illinois Flagship',
      description: 'The official AI chatbot for the University of Illinois',
      organization: 'University of Illinois',
      owner: 'illinois-chat@illinois.edu',
      collaboratorCount: 5,
      accessLevel: 'public',
      isPrivate: false,
    },
    documentCount: 12000,
  },
  CS101: {
    metadata: {
      ...base,
      course_admins: ['admin@illinois.edu'],
      project_description:
        'Course assistant for CS 101: Intro to Computing. Answers questions about lectures, MPs and the syllabus.',
      course_intro_message:
        'Hi! I am the CS 101 assistant. Ask me about lectures, MPs or exam logistics.',
      example_questions: [
        'When is the midterm and what does it cover?',
        'Explain recursion with a simple example',
        'How do I submit MP2?',
      ],
      tags: [
        { category: 'projectType', value: 'Course' },
        { category: 'organization', value: 'Grainger College of Engineering' },
        { category: 'general', value: 'Python' },
      ],
    },
    card: {
      title: 'CS 101 Assistant',
      description: 'Intro to Computing course assistant',
      organization: 'Grainger College of Engineering',
      projectType: 'Course',
      generalTags: ['Python'],
      owner: 'owner@illinois.edu',
      collaboratorCount: 2,
      accessLevel: 'public',
      isPrivate: false,
      knowledgeSources: [
        { name: 'Lecture slides', doc_count: 24 },
        { name: 'Syllabus', doc_count: 1 },
      ],
      created_at: '2026-08-20T15:00:00Z',
      last_updated_at: '2026-11-28T18:30:00Z',
    },
    documentCount: 42,
  },
  ECE220: {
    metadata: {
      ...base,
      is_private: true,
      course_owner: 'prof.lee@illinois.edu',
      course_admins: ['owner@illinois.edu'],
      approved_emails_list: ['student@illinois.edu'],
      project_description:
        'Computer Systems & Programming. Private to enrolled students.',
      tags: [{ category: 'projectType', value: 'Course' }],
    },
    card: {
      title: 'ECE 220 Helper',
      description: 'Computer Systems & Programming',
      organization: 'Electrical & Computer Engineering',
      projectType: 'Course',
      owner: 'prof.lee@illinois.edu',
      collaboratorCount: 4,
      accessLevel: 'private',
      isPrivate: true,
      created_at: '2026-01-12T15:00:00Z',
      last_updated_at: '2026-11-02T10:00:00Z',
    },
    documentCount: 118,
  },
  'Housing-FAQ': {
    metadata: {
      ...base,
      course_owner: 'housing@illinois.edu',
      project_description:
        'Answers questions about University Housing, move-in and dining plans.',
      tags: [{ category: 'projectType', value: 'Department' }],
    },
    card: {
      title: 'University Housing FAQ',
      description: 'Move-in, dining plans and residence halls',
      organization: 'University Housing',
      projectType: 'Department',
      owner: 'housing@illinois.edu',
      collaboratorCount: 1,
      accessLevel: 'public',
      isPrivate: false,
      created_at: '2025-07-01T15:00:00Z',
      last_updated_at: '2026-10-15T12:00:00Z',
    },
    documentCount: 230,
  },
  Research: {
    metadata: {
      ...base,
      course_owner: 'research@illinois.edu',
      project_description: 'Find professors based on your research interests.',
      tags: [{ category: 'projectType', value: 'Research' }],
    },
    card: {
      title: 'Illinois Research Finder',
      description: 'Find professors based on your research interests',
      organization: 'Office of the Vice Chancellor for Research',
      projectType: 'Research',
      owner: 'research@illinois.edu',
      collaboratorCount: 3,
      accessLevel: 'public',
      isPrivate: false,
      created_at: '2024-11-01T15:00:00Z',
      last_updated_at: '2026-11-30T09:00:00Z',
    },
    documentCount: 5120,
  },
  'Empty-Bot': {
    metadata: {
      ...base,
      project_description: 'A brand-new chatbot with no documents yet.',
    },
    card: {
      title: 'Empty-Bot',
      description: 'A brand-new chatbot with no documents yet',
      owner: 'owner@illinois.edu',
      collaboratorCount: 0,
      accessLevel: 'unlisted',
      isPrivate: false,
      created_at: '2026-12-01T15:00:00Z',
      last_updated_at: '2026-12-01T15:00:00Z',
    },
    documentCount: 0,
  },
}

export function getProject(
  courseName: string | null,
): DesignProject | undefined {
  return courseName ? PROJECTS[courseName] : undefined
}

export function toCard(
  courseName: string,
  project: DesignProject,
  email: string | null,
): ChatbotCardData {
  const { metadata } = project
  const userRole =
    email === metadata.course_owner
      ? 'owner'
      : email && metadata.course_admins.includes(email)
        ? 'admin'
        : email && metadata.approved_emails_list.includes(email)
          ? 'member'
          : undefined
  return { course_name: courseName, metadata, userRole, ...project.card }
}
