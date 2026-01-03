'use server';

import { ai } from '@/ai/genkit';
import { adminFirestore } from '@/firebase/server';
import { z } from 'zod';

export const searchDiscussions = ai.defineTool(
  {
    name: 'searchDiscussions',
    description: 'Search for discussions (threads) in the community forum.',
    inputSchema: z.object({
      query: z.string().describe('The search query for discussion titles.'),
    }),
    outputSchema: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        url: z.string(),
      })
    ),
  },
  async ({ query }) => {
    console.log(`Searching discussions for: "${query}"`);
    const threadsRef = adminFirestore.collection('threads');
    
    // Firestore doesn't support full-text search natively.
    // This is a basic prefix-match search.
    const snapshot = await threadsRef
      .where('title', '>=', query)
      .where('title', '<=', query + '\uf8ff')
      .limit(5)
      .get();
      
    if (snapshot.empty) {
        console.log("No matching discussions found.");
        return [];
    }

    const results = snapshot.docs.map((doc) => ({
      id: doc.id,
      title: doc.data().title,
      url: `/forum/threads/${doc.id}`,
    }));
    
    console.log("Found discussions:", results);
    return results;
  }
);
