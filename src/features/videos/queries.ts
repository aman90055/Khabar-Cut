'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/store/query-keys';
import {
  createVideo,
  updateVideo,
  deleteVideo,
  publishVideo,
} from './actions';
import type { VideoFilters, CreateVideoInput, UpdateVideoInput } from './types';

export function useVideos(filters?: VideoFilters) {
  return useQuery({
    queryKey: queryKeys.reels.list(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([k, v]) => {
          if (v !== undefined) params.set(k === 'categorySlug' ? 'category' : k, String(v));
        });
      }
      const queryStr = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`/api/reels${queryStr}`);
      if (!res.ok) throw new Error('Failed to fetch reels');
      return res.json();
    },
  });
}

export function useCreateVideo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateVideoInput) => {
      const res = await createVideo(data);
      if (!res.success) throw new Error('Failed to create reel');
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.reels.all });
    },
  });
}

export function useUpdateVideo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateVideoInput }) => {
      const res = await updateVideo(id, data);
      if (!res.success) throw new Error('Failed to update reel');
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.reels.all });
      if (data?.slug) {
        queryClient.invalidateQueries({ queryKey: queryKeys.reels.detail(data.slug) });
      }
    },
  });
}

export function useDeleteVideo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await deleteVideo(id);
      if (!res.success) throw new Error('Failed to delete reel');
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.reels.all });
    },
  });
}

export function usePublishVideo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await publishVideo(id);
      if (!res.success) throw new Error('Failed to publish reel');
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.reels.all });
      if (data?.slug) {
        queryClient.invalidateQueries({ queryKey: queryKeys.reels.detail(data.slug) });
      }
    },
  });
}

// Semantic Reels aliases
export const useReels = useVideos;
export const useCreateReel = useCreateVideo;
export const useUpdateReel = useUpdateVideo;
export const useDeleteReel = useDeleteVideo;
export const usePublishReel = usePublishVideo;
