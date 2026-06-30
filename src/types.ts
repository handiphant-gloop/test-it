/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  points: Point[];
  color: string;
  width: number;
}

export interface StickyNote {
  id: string;
  boardId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string; // hex or tailwind bg class
  textColor: string;
  text: string;
  drawing: string; // JSON serialized Stroke[] or svg path
  zIndex: number;
  authorName: string;
  updatedAt: number;
  updatedBy: string;
}

export interface Board {
  id: string;
  title: string;
  createdAt: string;
}

export interface UserCursor {
  id: string;
  userName: string;
  x: number;
  y: number;
  color: string;
  updatedAt: number;
}

export interface UserProfile {
  id: string;
  name: string;
  color: string;
}
