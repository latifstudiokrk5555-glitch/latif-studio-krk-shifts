import { RateCard, Shift } from '../types';
import { nowISO } from '../types';

export const INITIAL_RATE_CARDS: Omit<RateCard, 'created_at' | 'updated_at'>[] = [
  {
    id: 'rc-photo-6d2',
    service_type: 'photography',
    camera_key: 'canon_6d2_photo',
    camera_label: 'Canon 6D Mark II',
    min_rate: 3500,
    max_rate: 4000,
    is_default: true,
  },
  {
    id: 'rc-photo-a73',
    service_type: 'photography',
    camera_key: 'sony_a73_photo',
    camera_label: 'Sony A7 III',
    min_rate: 4500,
    max_rate: 7000,
    is_default: true,
  },
  {
    id: 'rc-video-6d2',
    service_type: 'videography',
    camera_key: 'canon_6d2_video',
    camera_label: 'Canon 6D Mark II',
    min_rate: 3500,
    max_rate: 4000,
    is_default: true,
  },
  {
    id: 'rc-video-a73',
    service_type: 'videography',
    camera_key: 'sony_a73_gimbal_video',
    camera_label: 'Sony A7 III + Gimbal',
    min_rate: 5000,
    max_rate: 8000,
    is_default: true,
  },
];

export const INITIAL_SHIFTS: Omit<Shift, 'created_at' | 'updated_at'>[] = [
  {
    id: 'shift-morning',
    category: 'morning',
    label: 'Morning Shift',
    start_time: '08:00',
    end_time: '14:00',
    color: '#3b82f6', // blue
  },
  {
    id: 'shift-evening',
    category: 'evening',
    label: 'Evening Shift',
    start_time: '14:00',
    end_time: '20:00',
    color: '#8b5cf6', // purple
  },
  {
    id: 'shift-night',
    category: 'night',
    label: 'Night Shift',
    start_time: '20:00',
    end_time: '04:00',
    color: '#06b6d4', // cyan
  },
  {
    id: 'shift-custom',
    category: 'custom',
    label: 'Custom Event',
    start_time: '10:00',
    end_time: '18:00',
    color: '#f59e0b', // amber
  },
];

export const INITIAL_EMPLOYEES = [
  {
    id: 'emp-1',
    full_name: 'Muhammad Tariq',
    phone: '+92 300 1234567',
    joining_date: '2023-01-15',
    job_role: 'Lead Photographer',
    is_active: true,
    notes: 'Specialist in wedding portraits & Canon 6D',
    created_at: nowISO(),
    updated_at: nowISO(),
  },
  {
    id: 'emp-2',
    full_name: 'Usman Ali',
    phone: '+92 301 7654321',
    joining_date: '2023-05-10',
    job_role: 'Senior Videographer',
    is_active: true,
    notes: 'Sony A7 III + Gimbal expert',
    created_at: nowISO(),
    updated_at: nowISO(),
  },
  {
    id: 'emp-3',
    full_name: 'Hamza Latif',
    phone: '+92 321 9876543',
    joining_date: '2023-09-01',
    job_role: 'Dual Operator (Photo & Video)',
    is_active: true,
    notes: 'Handles both photography & videography',
    created_at: nowISO(),
    updated_at: nowISO(),
  },
];
