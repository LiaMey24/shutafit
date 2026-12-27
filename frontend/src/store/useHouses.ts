import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { House } from '../matching/house';
import { useApp } from './useApp';

export type RequestState = 'pending' | 'accepted';

/** Demo delay before the other side "answers". */
const ANSWER_MS = 3000;

interface HousesState {
  /** My own household, when I published that it is looking. memberIds do not include me. */
  mine: House | null;
  /** My requests to join demo houses, by house id. */
  requests: Record<string, RequestState>;
  /** Candidates I invited to my house, by profile id. */
  invites: Record<string, RequestState>;
  publish: (house: House) => void;
  unpublish: () => void;
  requestToJoin: (houseId: string) => void;
  invite: (profileId: string) => void;
}

/** Offline demo only: stored on this device, and the answers are simulated. */
export const useHouses = create<HousesState>()(
  persist(
    (set, get) => {
      const answerLater = (key: 'requests' | 'invites', id: string) =>
        setTimeout(() => {
          if (get()[key][id] === 'pending') set({ [key]: { ...get()[key], [id]: 'accepted' } });
        }, ANSWER_MS);
      return {
        mine: null,
        requests: {},
        invites: {},
        publish: (mine) => set({ mine }),
        unpublish: () => set({ mine: null, invites: {} }),
        requestToJoin: (id) => {
          set({ requests: { ...get().requests, [id]: 'pending' } });
          answerLater('requests', id);
        },
        invite: (id) => {
          set({ invites: { ...get().invites, [id]: 'pending' } });
          answerLater('invites', id);
        },
      };
    },
    { name: 'shutafit-houses' },
  ),
);

// Resetting the profile also clears the house data.
useApp.subscribe((s, prev) => {
  if (prev.me && !s.me) useHouses.setState({ mine: null, requests: {}, invites: {} });
});
