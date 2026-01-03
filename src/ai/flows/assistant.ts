'use server';

import {ai} from '@/ai/genkit';
import {z} from 'zod';
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase-admin/firestore';
import {getAdminApp} from '@/firebase/admin';

const AssistantOutputSchema = z.object({
  response: z
    .string()
    .describe('The helpful, friendly, and concise response to the user query.'),
});

export const communityAssistant = ai.defineFlow(
  {
    name: 'communityAssistant',
    inputSchema: z.object({query: z.string()}),
    outputSchema: AssistantOutputSchema,
  },
  async (input, streamingCallback) => {
    const db = getAdminApp().firestore();
    const [threadsSnapshot, groupsSnapshot, usersSnapshot] = await Promise.all([
      getDocs(
        query(collection(db, 'threads'), orderBy('createdAt', 'desc'), limit(5))
      ),
      getDocs(
        query(collection(db, 'groups'), orderBy('memberCount', 'desc'), limit(5))
      ),
      getDocs(
        query(collection(db, 'users'), orderBy('lastActiveAt', 'desc'), limit(5))
      ),
    ]);

    const recentThreads = threadsSnapshot.docs.map(doc => ({
      id: doc.id,
      title: doc.data().title,
    }));
    const activeGroups = groupsSnapshot.docs.map(doc => ({
      id: doc.id,
      name: doc.data().name,
    }));
    const recentUsers = usersSnapshot.docs.map(doc => ({
      id: doc.id,
      displayName: doc.data().displayName,
    }));

    const llmResponse = await ai.generate({
      prompt: `You are the friendly and helpful AITSP community assistant.
      Your goal is to help users find information within the community platform.
      You can answer questions about discussions, groups, and members.
      Provide links to the relevant pages in markdown format (e.g., [link text](/path)).

      User query: "${input.query}"

      Here is some recent community data to help you answer:
      - Recent Discussions: ${JSON.stringify(recentThreads)}
      - Active Groups: ${JSON.stringify(activeGroups)}
      - Recently Active Users: ${JSON.stringify(recentUsers)}

      Based on the user's query and the data, provide a helpful response.
      If the query is a simple greeting, respond with a friendly welcome.
      If you don't have relevant information, suggest they try a broader search on the platform.`,
      model: 'googleai/gemini-1.5-flash-preview',
      output: {
        schema: AssistantOutputSchema,
      },
    });

    return llmResponse.output!;
  }
);
