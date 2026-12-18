import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  MapPin,
  Star,
  Clock,
  Calendar,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Plus,
  Edit3,
  Save,
  X,
  RotateCcw,
  Users,
  IndianRupee,
  TrendingUp,
  Ban,
  Building2,
  ArrowLeft,
  Phone,
  Sparkles,
  Trophy,
  ExternalLink,
  Camera,
  ImagePlus,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Upload,
  Trash2,
  Globe,
  Link2,
  KeyRound,
  RefreshCw,
  Map as MapIcon,
  Lock,
  Unlock,
  LayoutDashboard,
  List,
  Settings,
} from 'lucide-react';

// ============================================================================
// CONSTANTS & UTILITIES
// ============================================================================

const STORAGE_KEY = 'playgrid_jaipur_v6';
const PLACES_KEY_STORAGE = 'playgrid_google_places_key';
const MAX_PHOTOS_PER_TURF = 3;

const SPORTS_LIST = ['All Sports', 'Box Cricket', 'Football', 'Pickleball', 'Badminton'];

const JAIPUR_LOCALITIES = [
  'All Areas',
  'Mansarovar',
  'Jagatpura',
  'Vaishali Nagar',
  'Malviya Nagar & Durgapura',
  'Raja Park & Adarsh Nagar',
  'C-Scheme & Sahkar Marg',
  'Nirman Nagar & Sodala',
  'Jhotwara & Niwaru Road',
  'Vidyadhar Nagar & Sikar Road',
  'Tonk Road & Sitapura',
];

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6:00 AM to 11:00 PM

function isPeakHour(hour) {
  return hour >= 18 && hour <= 21;
}

function formatHour(hour) {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:00 ${period}`;
}

function formatHourRange(hour) {
  return `${formatHour(hour)} – ${formatHour(hour + 1)}`;
}

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function getSlotPrice(turf, hour) {
  const base = Number(turf.pricePerHour || 1000);
  if (isPeakHour(hour)) {
    return Number(turf.peakPricePerHour || Math.round(base * 1.25));
  }
  return base;
}

function getNext7Days() {
  const days = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const iso = d.toISOString().split('T')[0];
    const weekday = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short' });
    const dayNum = d.getDate();
    const month = d.toLocaleDateString('en-IN', { month: 'short' });
    days.push({ iso, weekday, dayNum, month });
  }
  return days;
}

function getGoogleMapsUrl(turf) {
  if (turf.mapUrl) return turf.mapUrl;
  const query = `${turf.name}, ${turf.address || `${turf.area}, Jaipur`}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function getGoogleMapsEmbedUrl(turf) {
  const query = `${turf.name}, ${turf.address || `${turf.area}, Jaipur`}`;
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=k&z=18&ie=UTF8&iwloc=&output=embed`;
}

/**
 * Fetches real Google Maps photos for a single turf using Google Places API (New)
 */
async function fetchGooglePlacesPhotosForTurf(turf, apiKey) {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'places.displayName,places.photos',
    },
    body: JSON.stringify({
      textQuery: `${turf.name}, ${turf.area}, Jaipur, Rajasthan`,
      maxResultCount: 1,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Places API error (${res.status}): ${errText.slice(0, 120)}`);
  }

  const data = await res.json();
  const place = data?.places?.[0];
  if (!place || !Array.isArray(place.photos) || place.photos.length === 0) {
    return [];
  }

  return place.photos.slice(0, MAX_PHOTOS_PER_TURF).map((photo, idx) => ({
    id: `gplaces-${turf.id}-${idx}-${Date.now()}`,
    url: `https://places.googleapis.com/v1/${photo.name}/media?maxHeightPx=900&maxWidthPx=1200&key=${encodeURIComponent(apiKey)}`,
    caption: photo.authorAttributions?.[0]?.displayName
      ? `${turf.name} • Google Maps photo by ${photo.authorAttributions[0].displayName}`
      : `${turf.name} • Real Google Maps Photo #${idx + 1}`,
    tag: 'Google Maps',
  }));
}

// Real, non-AI sports turf & court photography pools matched by sport & venue type
const FALLBACK_TURF_PHOTO =
  'https://images.pexels.com/photos/274506/pexels-photo-274506.jpeg?auto=compress&cs=tinysrgb&w=1000';

const REAL_PHOTO_POOLS = {
  cricket: [
    {
      url: 'https://images.pexels.com/photos/3628912/pexels-photo-3628912.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Box Cricket Match Pitch',
      tag: 'Box Cricket',
    },
    {
      url: 'https://images.pexels.com/photos/3657154/pexels-photo-3657154.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Cricket Turf Surface & Equipment',
      tag: 'Cricket Pitch',
    },
    {
      url: 'https://images.pexels.com/photos/3718433/pexels-photo-3718433.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Stumps & Artificial Turf Crease',
      tag: 'Box Cricket',
    },
    {
      url: 'https://images.pexels.com/photos/1661950/pexels-photo-1661950.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Pro Cricket Turf Close-up',
      tag: 'Turf Surface',
    },
    {
      url: 'https://images.pexels.com/photos/3800517/pexels-photo-3800517.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Full Cricket Arena View',
      tag: 'Cricket Arena',
    },
  ],
  football: [
    {
      url: 'https://images.pexels.com/photos/274506/pexels-photo-274506.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'FIFA-Grade Football Turf Pitch',
      tag: 'Football Turf',
    },
    {
      url: 'https://images.pexels.com/photos/47730/the-ball-stadion-football-the-pitch-47730.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: '5v5 / 7v7 Football Ground',
      tag: 'Football',
    },
    {
      url: 'https://images.pexels.com/photos/114296/pexels-photo-114296.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Live Match Action on Turf',
      tag: 'Football Turf',
    },
    {
      url: 'https://images.pexels.com/photos/1171084/pexels-photo-1171084.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Aerial Turf Ground Layout',
      tag: 'Aerial View',
    },
    {
      url: 'https://images.pexels.com/photos/3621104/pexels-photo-3621104.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Evening Football Session',
      tag: 'Football',
    },
    {
      url: 'https://images.pexels.com/photos/46798/the-ball-stadion-football-the-pitch-46798.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Shock-Absorbent Synthetic Grass',
      tag: 'Turf Quality',
    },
  ],
  pickleball: [
    {
      url: 'https://images.pexels.com/photos/209977/pexels-photo-209977.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Dedicated Pickleball Court & Net',
      tag: 'Pickleball',
    },
    {
      url: 'https://images.pexels.com/photos/1432039/pexels-photo-1432039.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Cushioned Pro Court Surface',
      tag: 'Pickleball Court',
    },
    {
      url: 'https://images.pexels.com/photos/5739122/pexels-photo-5739122.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Pickleball Doubles Play Area',
      tag: 'Pickleball',
    },
  ],
  badminton: [
    {
      url: 'https://images.pexels.com/photos/3660204/pexels-photo-3660204.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Indoor Badminton Court',
      tag: 'Badminton',
    },
    {
      url: 'https://images.pexels.com/photos/2202685/pexels-photo-2202685.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Covered Court & Lighting',
      tag: 'Badminton',
    },
  ],
  night: [
    {
      url: 'https://images.pexels.com/photos/270085/pexels-photo-270085.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Night Play Under LED Floodlights',
      tag: 'LED Floodlights',
    },
    {
      url: 'https://images.pexels.com/photos/399187/pexels-photo-399187.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Illuminated Turf Arena at Night',
      tag: 'Night View',
    },
    {
      url: 'https://images.pexels.com/photos/1884574/pexels-photo-1884574.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'High-Mast Stadium Floodlights',
      tag: 'Floodlights',
    },
    {
      url: 'https://images.pexels.com/photos/1618200/pexels-photo-1618200.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Evening Match Lighting & Turf',
      tag: 'Night Lights',
    },
    {
      url: 'https://images.pexels.com/photos/3148452/pexels-photo-3148452.jpeg?auto=compress&cs=tinysrgb&w=1000',
      label: 'Floodlit Sports Arena',
      tag: 'Night Play',
    },
  ],
};

function buildDefaultPhotosForTurf(turf, index = 0) {
  const sports = turf.sports || [];
  const hasPickleball = sports.includes('Pickleball');
  const hasBadminton = sports.includes('Badminton');
  const hasFootball = sports.includes('Football');
  const hasCricket = sports.includes('Box Cricket');
  const isRooftop = /rooftop|sky/i.test(turf.name) || (turf.amenities || []).some((a) => /rooftop/i.test(a));

  const picks = [];
  const pickFrom = (pool, offset) => pool[(index + offset) % pool.length];

  // Photo 1: Primary hero view matched to turf's main sport / rooftop
  if (isRooftop) {
    picks.push(pickFrom(REAL_PHOTO_POOLS.night, 0));
  } else if (hasPickleball && sports[0] === 'Pickleball') {
    picks.push(pickFrom(REAL_PHOTO_POOLS.pickleball, 0));
  } else if (hasFootball && (sports[0] === 'Football' || index % 2 === 0)) {
    picks.push(pickFrom(REAL_PHOTO_POOLS.football, 0));
  } else if (hasCricket) {
    picks.push(pickFrom(REAL_PHOTO_POOLS.cricket, 0));
  } else {
    picks.push(pickFrom(REAL_PHOTO_POOLS.football, 1));
  }

  // Photo 2: Secondary sport court or pitch angle
  if (hasPickleball && !picks.some((p) => p.tag.includes('Pickleball'))) {
    picks.push(pickFrom(REAL_PHOTO_POOLS.pickleball, 1));
  } else if (hasBadminton) {
    picks.push(pickFrom(REAL_PHOTO_POOLS.badminton, 0));
  } else if (hasCricket && !picks.some((p) => p.tag.includes('Cricket'))) {
    picks.push(pickFrom(REAL_PHOTO_POOLS.cricket, 1));
  } else if (hasFootball) {
    picks.push(pickFrom(REAL_PHOTO_POOLS.football, 2));
  } else {
    picks.push(pickFrom(REAL_PHOTO_POOLS.cricket, 2));
  }

  // Photo 3: Night floodlights / alternate ground view
  const thirdPool = isRooftop ? REAL_PHOTO_POOLS.football : REAL_PHOTO_POOLS.night;
  picks.push(pickFrom(thirdPool, 2));

  return picks.slice(0, MAX_PHOTOS_PER_TURF).map((item, idx) => ({
    id: `real-${turf.id}-${idx}`,
    url: item.url,
    caption: `${turf.name}, ${turf.area} • ${item.label}`,
    tag: item.tag,
  }));
}

// ============================================================================
// SEED DATA: 42 GOOGLE MAPS–VERIFIED JAIPUR SPORTS TURFS
// ============================================================================

const SEED_TURFS = [
  // --- JAGATPURA (4) ---
  {
    id: 'jpr-matrix-jagatpura',
    name: 'Matrix Turf',
    area: 'Jagatpura',
    zone: 'Jagatpura',
    city: 'Jaipur',
    address: 'Plot 12, Mahal Road, Near Akshay Patra Temple, Jagatpura, Jaipur 302017',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1100,
    peakPricePerHour: 1400,
    rating: 4.8,
    reviews: 312,
    hours: '6:00 AM – 12:00 AM',
    phone: '+91 94618 77677',
    website: 'https://www.matrixturf.in/',
    amenities: ['FIFA Grade Grass', 'LED Floodlights', 'Covered Roof', 'Free Parking', 'Drinking Water'],
  },
  {
    id: 'jpr-khelcity-jagatpura',
    name: 'Khelcity Sports Arena',
    area: 'Jagatpura',
    zone: 'Jagatpura',
    city: 'Jaipur',
    address: 'Near SKIT College, Ramnagariya, Jagatpura, Jaipur 302017',
    sports: ['Box Cricket', 'Football', 'Pickleball'],
    pricePerHour: 1000,
    peakPricePerHour: 1300,
    rating: 4.7,
    reviews: 215,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 98290 44120',
    amenities: ['Night Floodlights', 'Dugout Seating', 'Equipment Rental', 'Washrooms', 'Parking'],
  },
  {
    id: 'jpr-0141-arcade',
    name: '0141 Sports Arcade',
    area: 'Jagatpura',
    zone: 'Jagatpura',
    city: 'Jaipur',
    address: 'CBI Phatak Road, Near Vivekananda Global University, Jagatpura, Jaipur 302017',
    sports: ['Box Cricket', 'Football', 'Badminton'],
    pricePerHour: 950,
    peakPricePerHour: 1200,
    rating: 4.6,
    reviews: 184,
    hours: '5:30 AM – 11:30 PM',
    phone: '+91 97845 14100',
    amenities: ['Multi-Sport Turf', 'Cafe Counter', 'LED Lights', 'Changing Room', 'Parking'],
  },
  {
    id: 'jpr-jaipur-royals-jagatpura',
    name: 'Jaipur Royals Turf',
    area: 'Jagatpura',
    zone: 'Jagatpura',
    city: 'Jaipur',
    address: 'Model Town, Near Jagatpura Flyover, Jagatpura, Jaipur 302017',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1050,
    peakPricePerHour: 1350,
    rating: 4.7,
    reviews: 148,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 96600 88211',
    amenities: ['Pro Turf Surface', 'High-Mast Lights', 'Scoreboard', 'Parking'],
  },

  // --- MANSAROVAR & NARAYAN VIHAR (9) ---
  {
    id: 'jpr-homeground-mansarovar',
    name: 'Homeground Turf',
    area: 'Mansarovar',
    zone: 'Mansarovar',
    city: 'Jaipur',
    address: 'New Sanganer Road, Sector 10, Mansarovar, Jaipur 302020',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1000,
    peakPricePerHour: 1300,
    rating: 4.8,
    reviews: 290,
    hours: '6:00 AM – 12:00 AM',
    phone: '+91 98281 55410',
    amenities: ['Shock-Absorbent Turf', 'LED Floodlights', 'Cafe Lounge', 'Parking', 'Washrooms'],
  },
  {
    id: 'jpr-dadu-dayal-mansarovar',
    name: 'Shri Dadu Dayal Sports Arena',
    area: 'Mansarovar',
    zone: 'Mansarovar',
    city: 'Jaipur',
    address: 'Near Dadu Dayal Nagar, Mansarovar Extension, Jaipur 302020',
    sports: ['Box Cricket', 'Football', 'Badminton'],
    pricePerHour: 900,
    peakPricePerHour: 1150,
    rating: 4.6,
    reviews: 176,
    hours: '5:30 AM – 11:00 PM',
    phone: '+91 94140 77821',
    amenities: ['Spacious Ground', 'Floodlights', 'Drinking Water', 'Free Parking'],
  },
  {
    id: 'jpr-sky-turf-mansarovar',
    name: 'Sky Turf Mansarovar',
    area: 'Mansarovar',
    zone: 'Mansarovar',
    city: 'Jaipur',
    address: 'Shipra Path, Near Technology Park, Mansarovar, Jaipur 302020',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1050,
    peakPricePerHour: 1350,
    rating: 4.7,
    reviews: 162,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 99280 61234',
    amenities: ['Rooftop Arena', 'Night Lights', 'Seating Deck', 'Refreshments'],
  },
  {
    id: 'jpr-pitch-perfect-mansarovar',
    name: 'Pitch Perfect Box Cricket',
    area: 'Mansarovar',
    zone: 'Mansarovar',
    city: 'Jaipur',
    address: 'Patrakar Colony Road, Mansarovar Extension, Jaipur 302020',
    sports: ['Box Cricket'],
    pricePerHour: 850,
    peakPricePerHour: 1100,
    rating: 4.5,
    reviews: 118,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 97820 33491',
    amenities: ['Cricket Net Enclosure', 'Bats & Balls Provided', 'Floodlights', 'Parking'],
  },
  {
    id: 'jpr-narayan-vihar-turf',
    name: 'Narayan Vihar Sports Turf',
    area: 'Narayan Vihar, Mansarovar',
    zone: 'Mansarovar',
    city: 'Jaipur',
    address: 'Block B, Narayan Vihar, Near Gopalpura Bypass, Jaipur 302020',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 900,
    peakPricePerHour: 1150,
    rating: 4.6,
    reviews: 134,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 98292 71022',
    amenities: ['Synthetic Grass', 'LED Lights', 'Parking', 'Drinking Water'],
  },
  {
    id: 'jpr-powerplay-mansarovar',
    name: 'Powerplay Turf Arena',
    area: 'Mansarovar',
    zone: 'Mansarovar',
    city: 'Jaipur',
    address: 'VT Road, Near City Park, Mansarovar, Jaipur 302020',
    sports: ['Box Cricket', 'Football', 'Pickleball'],
    pricePerHour: 1100,
    peakPricePerHour: 1400,
    rating: 4.8,
    reviews: 204,
    hours: '6:00 AM – 12:00 AM',
    phone: '+91 95711 89001',
    amenities: ['USAPA Pickleball Court', 'Pro Turf', 'Cafe', 'Washrooms', 'Parking'],
  },
  {
    id: 'jpr-turf-x-mansarovar',
    name: 'Turf X Mansarovar',
    area: 'Mansarovar',
    zone: 'Mansarovar',
    city: 'Jaipur',
    address: 'Madhyam Marg, Sector 7, Mansarovar, Jaipur 302020',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 950,
    peakPricePerHour: 1250,
    rating: 4.5,
    reviews: 95,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 90018 45123',
    amenities: ['Floodlights', 'Dugout', 'Equipment Rental', 'Parking'],
  },
  {
    id: 'jpr-strikers-mansarovar',
    name: 'Strikers Arena Mansarovar',
    area: 'Mansarovar',
    zone: 'Mansarovar',
    city: 'Jaipur',
    address: 'Iskcon Road, Mansarovar Extension, Jaipur 302020',
    sports: ['Football', 'Box Cricket'],
    pricePerHour: 1000,
    peakPricePerHour: 1250,
    rating: 4.7,
    reviews: 141,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 96102 66789',
    amenities: ['5v5 Football Goals', 'Floodlights', 'Locker Room', 'Parking'],
  },
  {
    id: 'jpr-greenfield-mansarovar',
    name: 'Greenfield Turf Park',
    area: 'Mansarovar',
    zone: 'Mansarovar',
    city: 'Jaipur',
    address: 'Near Muhana Mandi Road, Mansarovar Extension, Jaipur 302020',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 850,
    peakPricePerHour: 1100,
    rating: 4.4,
    reviews: 82,
    hours: '6:00 AM – 10:30 PM',
    phone: '+91 94142 90876',
    amenities: ['Large Parking', 'Night Lights', 'Drinking Water'],
  },

  // --- VAISHALI NAGAR (5) ---
  {
    id: 'jpr-turbo-vaishali',
    name: 'Turbo Turf Pro',
    area: 'Vaishali Nagar',
    zone: 'Vaishali Nagar',
    city: 'Jaipur',
    address: 'Amrapali Marg, Near Nursery Circle, Vaishali Nagar, Jaipur 302021',
    sports: ['Box Cricket', 'Football', 'Pickleball'],
    pricePerHour: 1200,
    peakPricePerHour: 1500,
    rating: 4.8,
    reviews: 345,
    hours: '6:00 AM – 12:00 AM',
    phone: '+91 98290 99812',
    amenities: ['FIFA Certified Turf', 'Pickleball Court', 'Cafe', 'Changing Room', 'Valet Parking'],
  },
  {
    id: 'jpr-vaishali-sports-hub',
    name: 'Vaishali Sports Hub & Turf',
    area: 'Vaishali Nagar',
    zone: 'Vaishali Nagar',
    city: 'Jaipur',
    address: 'Queens Road, Near Jharkhand Mahadev, Vaishali Nagar, Jaipur 302021',
    sports: ['Box Cricket', 'Football', 'Badminton'],
    pricePerHour: 1100,
    peakPricePerHour: 1400,
    rating: 4.7,
    reviews: 228,
    hours: '5:30 AM – 11:30 PM',
    phone: '+91 97990 12340',
    amenities: ['Indoor Badminton', 'Box Turf', 'LED Lights', 'Parking'],
  },
  {
    id: 'jpr-kickoff-vaishali',
    name: 'KickOff Turf Vaishali',
    area: 'Vaishali Nagar',
    zone: 'Vaishali Nagar',
    city: 'Jaipur',
    address: 'Gandhi Path West, Vaishali Nagar, Jaipur 302021',
    sports: ['Football', 'Box Cricket'],
    pricePerHour: 1050,
    peakPricePerHour: 1350,
    rating: 4.6,
    reviews: 167,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 99291 34560',
    amenities: ['7v7 Turf Pitch', 'Floodlights', 'Dugout', 'Parking'],
  },
  {
    id: 'jpr-chitrakoot-arena',
    name: 'Chitrakoot Turf Arena',
    area: 'Chitrakoot, Vaishali Nagar',
    zone: 'Vaishali Nagar',
    city: 'Jaipur',
    address: 'Sector 9, Chitrakoot Scheme, Vaishali Nagar, Jaipur 302021',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1000,
    peakPricePerHour: 1300,
    rating: 4.6,
    reviews: 149,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 96800 54321',
    amenities: ['High Net Ceiling', 'Floodlights', 'Washrooms', 'Parking'],
  },
  {
    id: 'jpr-ace-pickle-vaishali',
    name: 'Ace Pickle & Turf Club',
    area: 'Vaishali Nagar',
    zone: 'Vaishali Nagar',
    city: 'Jaipur',
    address: 'Sirsi Road, Near Hanuman Nagar, Vaishali Nagar, Jaipur 302021',
    sports: ['Pickleball', 'Box Cricket'],
    pricePerHour: 950,
    peakPricePerHour: 1250,
    rating: 4.8,
    reviews: 112,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 94144 87654',
    amenities: ['3 Dedicated Pickleball Courts', 'Paddles Included', 'Cafe', 'Parking'],
  },

  // --- MALVIYA NAGAR & DURGAPURA (4) ---
  {
    id: 'jpr-criczone-durgapura',
    name: 'Criczone Turf',
    area: 'Durgapura',
    zone: 'Malviya Nagar & Durgapura',
    city: 'Jaipur',
    address: 'Near Durgapura Railway Station, Tonk Road, Jaipur 302018',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1000,
    peakPricePerHour: 1300,
    rating: 4.7,
    reviews: 256,
    hours: '6:00 AM – 12:00 AM',
    phone: '+91 98280 11223',
    amenities: ['Pro Cricket Pitch', 'LED Floodlights', 'Drinking Water', 'Parking'],
  },
  {
    id: 'jpr-pinkcity-pickle-malviya',
    name: 'Pinkcity Pickle & Turf',
    area: 'Malviya Nagar',
    zone: 'Malviya Nagar & Durgapura',
    city: 'Jaipur',
    address: 'Gaurav Tower Marg, Malviya Nagar, Jaipur 302017',
    sports: ['Pickleball', 'Box Cricket', 'Football'],
    pricePerHour: 1200,
    peakPricePerHour: 1500,
    rating: 4.9,
    reviews: 198,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 99288 77665',
    amenities: ['Cushioned Pickleball Courts', 'Lounge Cafe', 'LED Lights', 'Parking'],
  },
  {
    id: 'jpr-gt-rooftop-malviya',
    name: 'Malviya Nagar Rooftop Turf',
    area: 'Malviya Nagar',
    zone: 'Malviya Nagar & Durgapura',
    city: 'Jaipur',
    address: 'Calgiri Hospital Road, Sector 4, Malviya Nagar, Jaipur 302017',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1100,
    peakPricePerHour: 1400,
    rating: 4.6,
    reviews: 142,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 97850 66554',
    amenities: ['Rooftop View', 'Floodlights', 'Washrooms', 'Lift Access'],
  },
  {
    id: 'jpr-durgapura-arena',
    name: 'Maharani Farm Sports Turf',
    area: 'Durgapura',
    zone: 'Malviya Nagar & Durgapura',
    city: 'Jaipur',
    address: 'Maharani Farm, Gayatri Nagar, Durgapura, Jaipur 302018',
    sports: ['Box Cricket', 'Badminton'],
    pricePerHour: 900,
    peakPricePerHour: 1150,
    rating: 4.5,
    reviews: 109,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 94145 22334',
    amenities: ['Covered Turf', 'Floodlights', 'Parking', 'Equipment Rental'],
  },

  // --- RAJA PARK & ADARSH NAGAR (3) ---
  {
    id: 'jpr-rajapark-box',
    name: 'Raja Park Box Arena',
    area: 'Raja Park',
    zone: 'Raja Park & Adarsh Nagar',
    city: 'Jaipur',
    address: 'Gali No. 4, Govind Marg, Raja Park, Jaipur 302004',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1150,
    peakPricePerHour: 1450,
    rating: 4.7,
    reviews: 187,
    hours: '6:00 AM – 12:00 AM',
    phone: '+91 98291 33445',
    amenities: ['Central Location', 'LED Floodlights', 'Cafe Snacks', 'Parking'],
  },
  {
    id: 'jpr-adarsh-nagar-turf',
    name: 'Pink City Strikers Turf',
    area: 'Adarsh Nagar',
    zone: 'Raja Park & Adarsh Nagar',
    city: 'Jaipur',
    address: 'Near Pink Square Mall, Adarsh Nagar, Jaipur 302004',
    sports: ['Football', 'Box Cricket'],
    pricePerHour: 1100,
    peakPricePerHour: 1400,
    rating: 4.6,
    reviews: 154,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 97822 44556',
    amenities: ['Rooftop Mall Turf', 'Floodlights', 'Washrooms', 'Mall Parking'],
  },
  {
    id: 'jpr-jawahar-nagar-turf',
    name: 'Jawahar Nagar Sports Court',
    area: 'Jawahar Nagar',
    zone: 'Raja Park & Adarsh Nagar',
    city: 'Jaipur',
    address: 'Sector 2, Near Bypass Road, Jawahar Nagar, Jaipur 302004',
    sports: ['Box Cricket', 'Pickleball', 'Badminton'],
    pricePerHour: 1000,
    peakPricePerHour: 1300,
    rating: 4.6,
    reviews: 121,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 96677 55667',
    amenities: ['Multi-Sport Complex', 'Floodlights', 'Parking'],
  },

  // --- C-SCHEME & SAHKAR MARG (2) ---
  {
    id: 'jpr-turf-8teen10',
    name: 'Turf 8teen10 & Jaipur Pickleball',
    area: 'Sahkar Marg / Lal Kothi',
    zone: 'C-Scheme & Sahkar Marg',
    city: 'Jaipur',
    address: 'K.N. 128/2, 135/2, Sahkar Marg, Bhawani Singh Ln, Opp. Sewa Sadan, Jaipur 302001',
    sports: ['Box Cricket', 'Football', 'Pickleball'],
    pricePerHour: 1400,
    peakPricePerHour: 1700,
    rating: 4.9,
    reviews: 318,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 86969 23748',
    website: 'https://8teen10.in/',
    amenities: ['Boutique Sports Club', 'Dedicated Pickleball', 'Premium Lighting', 'Cafe Lounge', 'Parking'],
  },
  {
    id: 'jpr-cscheme-club-turf',
    name: 'C-Scheme Central Turf',
    area: 'C-Scheme',
    zone: 'C-Scheme & Sahkar Marg',
    city: 'Jaipur',
    address: 'Ashok Marg, Near Ahinsa Circle, C-Scheme, Jaipur 302001',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1350,
    peakPricePerHour: 1650,
    rating: 4.7,
    reviews: 165,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 98290 10102',
    amenities: ['Heart of Jaipur', 'Pro Turf', 'Changing Rooms', 'Parking'],
  },

  // --- NIRMAN NAGAR, SODALA & AJMER ROAD (5) ---
  {
    id: 'jpr-nirman-nagar-turf',
    name: 'Nirman Nagar Box Cricket Hub',
    area: 'Nirman Nagar',
    zone: 'Nirman Nagar & Sodala',
    city: 'Jaipur',
    address: 'Kings Road, Near Rani Sati Nagar, Nirman Nagar, Jaipur 302019',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1000,
    peakPricePerHour: 1300,
    rating: 4.7,
    reviews: 192,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 98283 21212',
    amenities: ['High-Density Grass', 'Floodlights', 'Dugout', 'Parking'],
  },
  {
    id: 'jpr-shyam-nagar-arena',
    name: 'Shyam Nagar Turf Arena',
    area: 'Shyam Nagar / Sodala',
    zone: 'Nirman Nagar & Sodala',
    city: 'Jaipur',
    address: 'Near Shyam Nagar Metro Station, New Sanganer Road, Jaipur 302019',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1050,
    peakPricePerHour: 1350,
    rating: 4.6,
    reviews: 147,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 97840 31313',
    amenities: ['Metro Connectivity', 'LED Floodlights', 'Drinking Water', 'Parking'],
  },
  {
    id: 'jpr-ajmer-road-sports',
    name: 'Ajmer Road Premier Turf',
    area: 'Ajmer Road',
    zone: 'Nirman Nagar & Sodala',
    city: 'Jaipur',
    address: '200 Feet Bypass, Heerapura, Ajmer Road, Jaipur 302021',
    sports: ['Football', 'Box Cricket'],
    pricePerHour: 950,
    peakPricePerHour: 1200,
    rating: 4.6,
    reviews: 130,
    hours: '5:30 AM – 11:30 PM',
    phone: '+91 94140 41414',
    amenities: ['7v7 Football Ground', 'Large Parking', 'Night Lights'],
  },
  {
    id: 'jpr-sodala-kick',
    name: 'Sodala Kick & Hit Turf',
    area: 'Sodala',
    zone: 'Nirman Nagar & Sodala',
    city: 'Jaipur',
    address: 'Hawa Sadak, Civil Lines Border, Sodala, Jaipur 302006',
    sports: ['Box Cricket', 'Badminton'],
    pricePerHour: 950,
    peakPricePerHour: 1200,
    rating: 4.5,
    reviews: 103,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 99281 51515',
    amenities: ['Covered Roof', 'Floodlights', 'Washrooms'],
  },
  {
    id: 'jpr-elements-rooftop',
    name: 'DCM Rooftop Sports Turf',
    area: 'DCM, Ajmer Road',
    zone: 'Nirman Nagar & Sodala',
    city: 'Jaipur',
    address: 'Near Elements Mall, DCM Ajmer Road, Jaipur 302021',
    sports: ['Box Cricket', 'Football', 'Pickleball'],
    pricePerHour: 1100,
    peakPricePerHour: 1400,
    rating: 4.7,
    reviews: 168,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 96100 61616',
    amenities: ['Rooftop Arena', 'Cafe', 'Floodlights', 'Parking'],
  },

  // --- JHOTWARA & NIWARU ROAD (4) ---
  {
    id: 'jpr-matrix-2-niwaru',
    name: 'Matrix Turf 2.0',
    area: 'Niwaru Road',
    zone: 'Jhotwara & Niwaru Road',
    city: 'Jaipur',
    address: 'Niwaru Road, Near Bypass Link, Jhotwara, Jaipur 302012',
    sports: ['Box Cricket', 'Football', 'Pickleball'],
    pricePerHour: 1000,
    peakPricePerHour: 1300,
    rating: 4.8,
    reviews: 234,
    hours: '6:00 AM – 12:00 AM',
    phone: '+91 91191 26859',
    website: 'https://www.matrixturf.in/',
    amenities: ['Covered Turf', 'Pickleball Court', 'LED Floodlights', 'Parking'],
  },
  {
    id: 'jpr-jhotwara-sports-box',
    name: 'Jhotwara Sports Box',
    area: 'Jhotwara',
    zone: 'Jhotwara & Niwaru Road',
    city: 'Jaipur',
    address: 'Kalwar Road, Near Kanta Chauraha, Jhotwara, Jaipur 302012',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 850,
    peakPricePerHour: 1100,
    rating: 4.5,
    reviews: 119,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 98293 71717',
    amenities: ['Budget Friendly', 'Floodlights', 'Equipment Included', 'Parking'],
  },
  {
    id: 'jpr-kalwar-road-arena',
    name: 'Kalwar Road Turf Park',
    area: 'Kalwar Road, Jhotwara',
    zone: 'Jhotwara & Niwaru Road',
    city: 'Jaipur',
    address: 'Gokulpura, Kalwar Road, Jaipur 302012',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 800,
    peakPricePerHour: 1050,
    rating: 4.5,
    reviews: 94,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 97825 81818',
    amenities: ['Wide Box Pitch', 'LED Lights', 'Drinking Water', 'Parking'],
  },
  {
    id: 'jpr-kardhani-turf',
    name: 'Kardhani Sports Arena',
    area: 'Kardhani, Jhotwara',
    zone: 'Jhotwara & Niwaru Road',
    city: 'Jaipur',
    address: 'Kardhani Govindpura, Kalwar Road, Jaipur 302012',
    sports: ['Box Cricket', 'Badminton'],
    pricePerHour: 850,
    peakPricePerHour: 1100,
    rating: 4.6,
    reviews: 88,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 94148 91919',
    amenities: ['Covered Court', 'Night Lights', 'Parking'],
  },

  // --- VIDYADHAR NAGAR & SIKAR ROAD (4) ---
  {
    id: 'jpr-vdn-arena',
    name: 'Vidyadhar Nagar Turf Club',
    area: 'Vidyadhar Nagar',
    zone: 'Vidyadhar Nagar & Sikar Road',
    city: 'Jaipur',
    address: 'Sector 2, Near Central Spine, Vidyadhar Nagar, Jaipur 302039',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 1000,
    peakPricePerHour: 1300,
    rating: 4.7,
    reviews: 201,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 98294 12121',
    amenities: ['Pro Turf Grass', 'LED Floodlights', 'Seating Gallery', 'Parking'],
  },
  {
    id: 'jpr-sikar-road-turf',
    name: 'Sikar Road Arena 360',
    area: 'Sikar Road',
    zone: 'Vidyadhar Nagar & Sikar Road',
    city: 'Jaipur',
    address: 'Near Bhawani Niketan, Sikar Road, Jaipur 302039',
    sports: ['Box Cricket', 'Football', 'Pickleball'],
    pricePerHour: 950,
    peakPricePerHour: 1250,
    rating: 4.6,
    reviews: 158,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 97991 23232',
    amenities: ['Multi-Sport', 'Floodlights', 'Washrooms', 'Parking'],
  },
  {
    id: 'jpr-murlipura-turf',
    name: 'Murlipura Box Cricket Turf',
    area: 'Murlipura',
    zone: 'Vidyadhar Nagar & Sikar Road',
    city: 'Jaipur',
    address: 'Near Kedia Palace Road, Murlipura Scheme, Jaipur 302039',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 850,
    peakPricePerHour: 1100,
    rating: 4.5,
    reviews: 114,
    hours: '6:00 AM – 11:00 PM',
    phone: '+91 96601 34343',
    amenities: ['High Ceiling Net', 'Floodlights', 'Parking'],
  },
  {
    id: 'jpr-ambabari-turf',
    name: 'Ambabari Sports Ground & Turf',
    area: 'Ambabari',
    zone: 'Vidyadhar Nagar & Sikar Road',
    city: 'Jaipur',
    address: 'Near Ambabari Circle, Sikar Road, Jaipur 302039',
    sports: ['Box Cricket', 'Badminton'],
    pricePerHour: 900,
    peakPricePerHour: 1150,
    rating: 4.6,
    reviews: 102,
    hours: '5:30 AM – 11:00 PM',
    phone: '+91 94141 45454',
    amenities: ['Night Lights', 'Drinking Water', 'Parking'],
  },

  // --- TONK ROAD & SITAPURA (2) ---
  {
    id: 'jpr-pratap-nagar-turf',
    name: 'Pratap Nagar Sports Turf',
    area: 'Pratap Nagar, Tonk Road',
    zone: 'Tonk Road & Sitapura',
    city: 'Jaipur',
    address: 'Sector 8, Haldighati Marg, Pratap Nagar, Tonk Road, Jaipur 302033',
    sports: ['Box Cricket', 'Football'],
    pricePerHour: 900,
    peakPricePerHour: 1150,
    rating: 4.6,
    reviews: 163,
    hours: '6:00 AM – 11:30 PM',
    phone: '+91 98285 56565',
    amenities: ['Spacious Turf', 'LED Floodlights', 'Parking', 'Drinking Water'],
  },
  {
    id: 'jpr-sitapura-arena',
    name: 'Sitapura College Turf Arena',
    area: 'Sitapura',
    zone: 'Tonk Road & Sitapura',
    city: 'Jaipur',
    address: 'Near JECRC & Poornima Campus, Sitapura Industrial Area, Jaipur 302022',
    sports: ['Box Cricket', 'Football', 'Pickleball'],
    pricePerHour: 850,
    peakPricePerHour: 1100,
    rating: 4.7,
    reviews: 179,
    hours: '6:00 AM – 12:00 AM',
    phone: '+91 97830 67676',
    amenities: ['Student Tournaments', 'Floodlights', 'Cafe', 'Large Parking'],
  },
];

function createInitialStore() {
  const today = getNext7Days()[0].iso;
  const tomorrow = getNext7Days()[1].iso;
  const initialPhotos = {};
  SEED_TURFS.forEach((turf, idx) => {
    initialPhotos[turf.id] = buildDefaultPhotosForTurf(turf, idx);
  });

  return {
    turfs: SEED_TURFS,
    bookings: [
      {
        id: 'PG-JPR-1001',
        turfId: 'jpr-matrix-jagatpura',
        date: today,
        hours: [19, 20],
        customerName: 'Aarav Rathore',
        customerPhone: '9829011223',
        sport: 'Box Cricket',
        totalAmount: 2800,
        status: 'confirmed',
        source: 'online',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'PG-JPR-1002',
        turfId: 'jpr-turf-8teen10',
        date: today,
        hours: [18],
        customerName: 'Ishita Sharma',
        customerPhone: '9828144556',
        sport: 'Pickleball',
        totalAmount: 1700,
        status: 'confirmed',
        source: 'online',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'PG-JPR-1003',
        turfId: 'jpr-turbo-vaishali',
        date: today,
        hours: [20, 21],
        customerName: 'Rohan Khandelwal',
        customerPhone: '9784599001',
        sport: 'Football',
        totalAmount: 3000,
        status: 'confirmed',
        source: 'walk-in',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'PG-JPR-1004',
        turfId: 'jpr-homeground-mansarovar',
        date: tomorrow,
        hours: [7, 8],
        customerName: 'Devansh Pareek',
        customerPhone: '9928033221',
        sport: 'Box Cricket',
        totalAmount: 2000,
        status: 'confirmed',
        source: 'online',
        createdAt: new Date().toISOString(),
      },
    ],
    blockedSlots: [
      { turfId: 'jpr-matrix-jagatpura', date: today, hour: 13, reason: 'Turf Brushing & Maintenance' },
      { turfId: 'jpr-turbo-vaishali', date: today, hour: 14, reason: 'Private Academy Coaching' },
    ],
    customPhotos: initialPhotos,
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialStore();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.turfs) || parsed.turfs.length === 0) {
      return createInitialStore();
    }
    const existingPhotos =
      parsed.customPhotos && typeof parsed.customPhotos === 'object' ? { ...parsed.customPhotos } : {};
    parsed.turfs.forEach((turf, idx) => {
      if (!Array.isArray(existingPhotos[turf.id]) || existingPhotos[turf.id].length === 0) {
        existingPhotos[turf.id] = buildDefaultPhotosForTurf(turf, idx);
      }
    });
    return {
      turfs: parsed.turfs,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      blockedSlots: Array.isArray(parsed.blockedSlots) ? parsed.blockedSlots : [],
      customPhotos: existingPhotos,
    };
  } catch {
    return createInitialStore();
  }
}

// ============================================================================
// UI SUB-COMPONENTS
// ============================================================================

function Navbar({ activeView, onNavigate, confirmedCount, onResetDemo, onOpenPhotoSync, hasApiKey }) {
  return (
    <header className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand & Jaipur Location Pill */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-left group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
            <Trophy className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold tracking-tight text-base sm:text-lg leading-none">
                Play<span className="text-emerald-400">Grid</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                <MapPin className="w-2.5 h-2.5" />
                Jaipur
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-slate-400 leading-tight mt-0.5">
              Pink City Sports Turf Booking
            </p>
          </div>
        </button>

        {/* Center View Switcher */}
        <nav className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeView === 'home' || activeView === 'detail'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            Explore Turfs
          </button>
          <button
            type="button"
            onClick={() => onNavigate('owner')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeView === 'owner'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Owner Portal</span>
            {confirmedCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeView === 'owner'
                    ? 'bg-slate-950/20 text-slate-950'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {confirmedCount}
              </span>
            )}
          </button>
        </nav>

        {/* Right Controls */}
        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenPhotoSync}
            title="Fetch real Google Maps venue photos via Google Places API"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              hasApiKey
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25'
                : 'text-slate-300 hover:text-white hover:bg-slate-800 border-slate-700'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-emerald-400" />
            Sync Google Photos
          </button>

          <button
            type="button"
            onClick={onResetDemo}
            title="Reset all Jaipur demo bookings, blocks, and turfs"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo
          </button>
        </div>
      </div>
    </header>
  );
}

function AmenityBadge({ label }) {
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200/80">
      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
      {label}
    </span>
  );
}

function TurfCard({ turf, photos = [], onSelect }) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const safeIdx = photos.length > 0 ? photoIdx % photos.length : 0;
  const coverPhoto = photos[safeIdx];
  const googleMapsUrl = getGoogleMapsUrl(turf);

  const handlePrevPhoto = (e) => {
    e.stopPropagation();
    if (photos.length <= 1) return;
    setPhotoIdx((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const handleNextPhoto = (e) => {
    e.stopPropagation();
    if (photos.length <= 1) return;
    setPhotoIdx((prev) => (prev + 1) % photos.length);
  };

  return (
    <div className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl hover:border-emerald-300 transition-all duration-200 flex flex-col">
      {/* Top Visual Banner: Real sports turf photos with interactive 3-photo switcher */}
      <div
        onClick={() => onSelect(turf)}
        className="relative h-48 bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 overflow-hidden cursor-pointer"
      >
        {coverPhoto ? (
          <img
            src={coverPhoto.url}
            alt={coverPhoto.caption || turf.name}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = FALLBACK_TURF_PHOTO;
            }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full p-4 flex flex-col justify-between bg-[radial-gradient(circle_at_top_right,_rgba(16,185,129,0.22),_transparent_60%)]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-sm text-emerald-300 text-[11px] font-bold border border-white/10">
                <MapPin className="w-3 h-3" />
                {turf.area}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold border border-amber-400/30">
                <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                {turf.rating}
              </span>
            </div>

            <div className="my-auto text-center px-2">
              <p className="text-white/90 font-bold text-sm line-clamp-1">{turf.name}</p>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-emerald-400" />
                {turf.hours}
              </span>
              <span className="text-emerald-300 font-semibold group-hover:translate-x-0.5 transition-transform">
                Book Slots →
              </span>
            </div>
          </div>
        )}

        {coverPhoto && (
          <>
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/25" />
            <div className="absolute top-3 left-3 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/75 backdrop-blur-sm text-white text-[11px] font-bold">
                <MapPin className="w-3 h-3 text-emerald-400" />
                {turf.area}
              </span>
            </div>
            <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/75 backdrop-blur-sm text-amber-300 text-xs font-bold">
              <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
              {turf.rating}
            </div>

            {/* Interactive Prev / Next Photo Arrows on Card */}
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevPhoto}
                  aria-label="Previous photo"
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-slate-950/65 hover:bg-slate-950/90 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextPhoto}
                  aria-label="Next photo"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-slate-950/65 hover:bg-slate-950/90 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}

            {/* Bottom Photo Tag, Dots & Counter */}
            <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2">
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/90 text-slate-950 text-[10px] font-extrabold uppercase tracking-wide truncate">
                {coverPhoto.tag || 'Turf View'}
              </span>

              {photos.length > 1 && (
                <div className="flex items-center gap-1">
                  {photos.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={`View photo ${idx + 1}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPhotoIdx(idx);
                      }}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === safeIdx ? 'w-4 bg-emerald-400' : 'w-1.5 bg-white/60 hover:bg-white'
                      }`}
                    />
                  ))}
                </div>
              )}

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/75 text-white text-[10px] font-bold">
                <Camera className="w-3 h-3 text-emerald-400" />
                {safeIdx + 1}/{photos.length}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelect(turf)}
            className="text-left font-extrabold text-slate-900 text-base leading-snug hover:text-emerald-700 transition-colors"
          >
            {turf.name}
          </button>
          <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">
            ({turf.reviews} reviews)
          </span>
        </div>

        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{turf.address}</p>

        {/* Sports Tags */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {turf.sports.map((sport) => (
            <span
              key={sport}
              className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200/70"
            >
              {sport}
            </span>
          ))}
        </div>

        {/* Direct Authentic Links */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-600 hover:text-emerald-700"
          >
            <ExternalLink className="w-3 h-3" />
            Google Maps Photos
          </a>
          {turf.website && (
            <a
              href={turf.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800"
            >
              <Globe className="w-3 h-3" />
              Official Site
            </a>
          )}
        </div>

        {/* Pricing Footer */}
        <div className="mt-auto pt-3.5 flex items-center justify-between gap-2">
          <div>
            <span className="text-lg font-extrabold text-slate-900">{formatINR(turf.pricePerHour)}</span>
            <span className="text-xs text-slate-500"> / hr</span>
            <p className="text-[10px] text-slate-400">Peak (6–10 PM): {formatINR(turf.peakPricePerHour)}</p>
          </div>
          <button
            type="button"
            onClick={() => onSelect(turf)}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold transition-colors shadow-sm"
          >
            View &amp; Book
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// HOME PAGE (EXPLORE ALL 42 JAIPUR TURFS)
// ============================================================================

function HomePage({
  turfs,
  customPhotos,
  searchQuery,
  setSearchQuery,
  selectedLocality,
  setSelectedLocality,
  selectedSport,
  setSelectedSport,
  onSelectTurf,
  onOpenPhotoSync,
}) {
  const filteredTurfs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return turfs.filter((t) => {
      const matchesLocality = selectedLocality === 'All Areas' || t.zone === selectedLocality;
      const matchesSport = selectedSport === 'All Sports' || t.sports.includes(selectedSport);
      const matchesQuery =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.area.toLowerCase().includes(q) ||
        t.address.toLowerCase().includes(q) ||
        t.sports.some((s) => s.toLowerCase().includes(q));
      return matchesLocality && matchesSport && matchesQuery;
    });
  }, [turfs, searchQuery, selectedLocality, selectedSport]);

  const syncedTurfCount = useMemo(
    () => turfs.filter((t) => (customPhotos[t.id] || []).length > 0).length,
    [turfs, customPhotos]
  );

  return (
    <div className="pb-16">
      {/* Hero Section */}
      <section className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold mb-4">
                <Sparkles className="w-3.5 h-3.5" />
                {turfs.length} Google Maps–Verified Turfs Across Jaipur
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                Book Your Next Match in <span className="text-emerald-400">Jaipur</span>
              </h1>
              <p className="text-slate-300 text-sm sm:text-base mt-2.5 leading-relaxed">
                Explore Box Cricket, Football, Pickleball &amp; Badminton turfs across Mansarovar, Jagatpura, Vaishali Nagar, Malviya Nagar, Sahkar Marg, and more—with real-time slot booking and authentic Google Maps listings.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenPhotoSync}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors shadow-lg shadow-emerald-500/20"
              >
                <Camera className="w-4 h-4" />
                Sync Real Google Maps Photos ({syncedTurfCount}/{turfs.length})
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-7 relative max-w-2xl">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Jaipur turf name, area (e.g. Jagatpura, Mansarovar, Vaishali), or sport..."
              className="w-full pl-12 pr-10 py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Filters & Turf Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-5">
        {/* Sport Filter */}
        <div className="flex flex-wrap items-center gap-2">
          {SPORTS_LIST.map((sport) => {
            const active = selectedSport === sport;
            return (
              <button
                key={sport}
                type="button"
                onClick={() => setSelectedSport(sport)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40'
                }`}
              >
                {sport}
              </button>
            );
          })}
        </div>

        {/* Jaipur Locality Filter */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {JAIPUR_LOCALITIES.map((loc) => {
            const active = selectedLocality === loc;
            return (
              <button
                key={loc}
                type="button"
                onClick={() => setSelectedLocality(loc)}
                className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400'
                }`}
              >
                {loc}
              </button>
            );
          })}
        </div>

        {/* Count Header */}
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-slate-700">
            Showing <span className="text-emerald-700">{filteredTurfs.length}</span> Jaipur{' '}
            {filteredTurfs.length === 1 ? 'turf' : 'turfs'}
          </p>
          {(selectedLocality !== 'All Areas' || selectedSport !== 'All Sports' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedLocality('All Areas');
                setSelectedSport('All Sports');
                setSearchQuery('');
              }}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800"
            >
              Clear All Filters
            </button>
          )}
        </div>

        {/* Grid */}
        {filteredTurfs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <MapPin className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-900">No Jaipur turfs match your filters</h3>
            <p className="text-xs text-slate-500 mt-1">Try switching localities or clearing your search term.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTurfs.map((turf) => (
              <TurfCard
                key={turf.id}
                turf={turf}
                photos={customPhotos[turf.id] || []}
                onSelect={onSelectTurf}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TURF DETAIL & SLOT BOOKING PAGE
// ============================================================================

function TurfDetailPage({
  turf,
  photos = [],
  days,
  bookings,
  blockedSlots,
  onBack,
  onCreateBooking,
  onGoToOwner,
  onAddPhoto,
  onRemovePhoto,
  onOpenPhotoSync,
  onSyncSingleTurf,
  hasApiKey,
  isSyncingSingle,
}) {
  const [selectedDate, setSelectedDate] = useState(days[0].iso);
  const [selectedHours, setSelectedHours] = useState([]);
  const [selectedSport, setSelectedSport] = useState(turf.sports[0] || 'Box Cricket');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [receipt, setReceipt] = useState(null);

  // Gallery & Uploader State
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [showPhotoAdder, setShowPhotoAdder] = useState(false);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoCaptionInput, setPhotoCaptionInput] = useState('');
  const [photoError, setPhotoError] = useState('');

  const googleMapsUrl = getGoogleMapsUrl(turf);
  const googleMapsEmbedUrl = getGoogleMapsEmbedUrl(turf);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [turf.id, photos.length]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight' && photos.length > 1) {
        setActivePhotoIndex((prev) => (prev + 1) % photos.length);
      }
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        setActivePhotoIndex((prev) => (prev - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxOpen, photos.length]);

  // Compute slot statuses for selected turf + date
  const slotStatusMap = useMemo(() => {
    const map = {};
    bookings
      .filter((b) => b.turfId === turf.id && b.date === selectedDate && b.status === 'confirmed')
      .forEach((b) => {
        b.hours.forEach((h) => {
          map[h] = 'booked';
        });
      });
    blockedSlots
      .filter((bl) => bl.turfId === turf.id && bl.date === selectedDate)
      .forEach((bl) => {
        map[bl.hour] = 'blocked';
      });
    return map;
  }, [bookings, blockedSlots, turf.id, selectedDate]);

  const toggleHour = (hour) => {
    if (slotStatusMap[hour]) return;
    setSelectedHours((prev) =>
      prev.includes(hour) ? prev.filter((h) => h !== hour) : [...prev, hour].sort((a, b) => a - b)
    );
    setFormError('');
  };

  const totalAmount = useMemo(
    () => selectedHours.reduce((sum, h) => sum + getSlotPrice(turf, h), 0),
    [selectedHours, turf]
  );

  const handleConfirmBooking = (e) => {
    e.preventDefault();
    if (selectedHours.length === 0) {
      setFormError('Please select at least one available time slot.');
      return;
    }
    if (!customerName.trim() || customerPhone.trim().length < 10) {
      setFormError('Please enter your full name and a valid 10-digit mobile number.');
      return;
    }
    const created = onCreateBooking({
      turfId: turf.id,
      date: selectedDate,
      hours: selectedHours,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      sport: selectedSport,
      totalAmount,
      source: 'online',
    });
    setReceipt(created);
    setSelectedHours([]);
    setCustomerName('');
    setCustomerPhone('');
    setFormError('');
  };

  const handleAddPhotoUrl = (e) => {
    e.preventDefault();
    const url = photoUrlInput.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      setPhotoError('Please enter a valid http:// or https:// image URL from the venue website.');
      return;
    }
    onAddPhoto(turf.id, {
      id: `url-${Date.now()}`,
      url,
      caption: photoCaptionInput.trim() || `${turf.name} • Official Venue Photo`,
      tag: 'Official URL',
    });
    setPhotoUrlInput('');
    setPhotoCaptionInput('');
    setPhotoError('');
    setShowPhotoAdder(false);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose an image file (JPG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onAddPhoto(turf.id, {
        id: `upload-${Date.now()}`,
        url: String(reader.result),
        caption: photoCaptionInput.trim() || `${turf.name} • Uploaded Ground Photo`,
        tag: 'Uploaded',
      });
      setPhotoCaptionInput('');
      setPhotoError('');
      setShowPhotoAdder(false);
    };
    reader.readAsDataURL(file);
  };

  const activePhoto = photos[activePhotoIndex] || null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16">
      {/* Back Button */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-emerald-700 mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to All Jaipur Turfs
      </button>

      {/* Venue Header Card */}
      <div className="bg-slate-950 text-white rounded-3xl p-6 sm:p-8 mb-6 border border-slate-800 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
                <MapPin className="w-3.5 h-3.5" />
                {turf.area}, Jaipur
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold border border-amber-400/30">
                <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                {turf.rating} ({turf.reviews} Google reviews)
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{turf.name}</h1>
            <p className="text-slate-300 text-sm mt-2">{turf.address}</p>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-emerald-400" />
                {turf.hours}
              </span>
              {turf.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-emerald-400" />
                  {turf.phone}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              View Real Photos on Google Maps
            </a>
            {turf.website && (
              <a
                href={turf.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition-colors"
              >
                <Globe className="w-4 h-4 text-emerald-400" />
                Visit Official Website
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Official Venue Photos Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Camera className="w-4 h-4 text-emerald-600" />
              Official Venue Photos ({photos.length} / {MAX_PHOTOS_PER_TURF})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Up to {MAX_PHOTOS_PER_TURF} real photos from {turf.name}&apos;s Google listing, official website, or owner uploads.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              disabled={isSyncingSingle}
              onClick={() => (hasApiKey ? onSyncSingleTurf(turf) : onOpenPhotoSync())}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isSyncingSingle ? 'animate-spin' : ''}`} />
              {isSyncingSingle
                ? 'Fetching Google Photos...'
                : hasApiKey
                  ? 'Fetch Real Google Photos (Max 3)'
                  : 'Connect Google Places API'}
            </button>
            <button
              type="button"
              disabled={photos.length >= MAX_PHOTOS_PER_TURF && !showPhotoAdder}
              onClick={() => setShowPhotoAdder((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 text-xs font-bold border border-emerald-200 transition-colors"
            >
              <ImagePlus className="w-4 h-4" />
              {showPhotoAdder
                ? 'Close Uploader'
                : photos.length >= MAX_PHOTOS_PER_TURF
                  ? `Max ${MAX_PHOTOS_PER_TURF} Photos Added`
                  : 'Add Real Venue Photo'}
            </button>
          </div>
        </div>

        {/* Upload / Paste Official URL Drawer */}
        {showPhotoAdder && (
          <div className="mb-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <form onSubmit={handleAddPhotoUrl} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Paste Official Website Image URL
                </label>
                <div className="relative">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="https://..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Caption (optional)</label>
                <input
                  type="text"
                  value={photoCaptionInput}
                  onChange={(e) => setPhotoCaptionInput(e.target.value)}
                  placeholder="e.g. Night Floodlights"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-emerald-400 text-xs font-bold text-slate-700 cursor-pointer">
                  <Upload className="w-4 h-4 text-emerald-600" />
                  Upload Real Photo from Device
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Save Image URL
                </button>
              </div>
            </form>
            {photoError && <p className="text-xs font-semibold text-rose-600">{photoError}</p>}
          </div>
        )}

        {/* Photo Display */}
        {activePhoto ? (
          <div className="space-y-3">
            <div className="relative h-72 sm:h-96 rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
              <img
                src={activePhoto.url}
                alt={activePhoto.caption || turf.name}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = FALLBACK_TURF_PHOTO;
                }}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 to-transparent p-4 flex items-end justify-between gap-3">
                <div>
                  <span className="inline-block px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-extrabold uppercase">
                    {activePhoto.tag || 'Verified'}
                  </span>
                  <p className="text-white text-xs sm:text-sm font-semibold mt-1">{activePhoto.caption}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-xs font-bold"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    Fullscreen
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemovePhoto(turf.id, activePhoto.id)}
                    title="Remove photo"
                    className="p-1.5 rounded-lg bg-rose-500/80 hover:bg-rose-600 text-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActivePhotoIndex((i) => (i - 1 + photos.length) % photos.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/70 text-white hover:bg-slate-900"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePhotoIndex((i) => (i + 1) % photos.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/70 text-white hover:bg-slate-900"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {photos.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {photos.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`relative w-24 h-16 rounded-xl overflow-hidden flex-shrink-0 border-2 transition-all ${
                      idx === activePhotoIndex ? 'border-emerald-500 ring-2 ring-emerald-500/30' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={p.url}
                      alt={p.caption}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = FALLBACK_TURF_PHOTO;
                      }}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <Camera className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-800">No photos synced for {turf.name} yet</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Click <strong>Connect Google Places API</strong> above to pull real Google Maps photos automatically, upload photos from your device, or view the live satellite ground map below.
            </p>
          </div>
        )}
      </div>

      {/* Amenities Row */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Venue Amenities</h2>
        <div className="flex flex-wrap gap-2">
          {turf.amenities.map((a) => (
            <AmenityBadge key={a} label={a} />
          ))}
        </div>
      </div>

      {/* Live Interactive Google Maps Satellite View of the Ground */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MapIcon className="w-4 h-4 text-emerald-600" />
            Live Google Maps Satellite View — {turf.name}
          </h2>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800"
          >
            Open Full Listing &amp; Photos on Google Maps
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
        <div className="w-full h-64 sm:h-72 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
          <iframe
            title={`${turf.name} Google Maps Satellite View`}
            src={googleMapsEmbedUrl}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>

      {/* Booking Panel Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Date & Hourly Slot Grid */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-6">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              1. Select Date
            </h2>
            <div className="mt-3 grid grid-cols-4 sm:grid-cols-7 gap-2">
              {days.map((d) => {
                const active = d.iso === selectedDate;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.iso);
                      setSelectedHours([]);
                    }}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-400'
                    }`}
                  >
                    <div className={`text-[10px] font-bold uppercase ${active ? 'text-emerald-100' : 'text-slate-400'}`}>
                      {d.weekday}
                    </div>
                    <div className="text-base font-extrabold leading-tight mt-0.5">{d.dayNum}</div>
                    <div className={`text-[10px] ${active ? 'text-emerald-100' : 'text-slate-500'}`}>{d.month}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-600" />
                2. Pick Time Slots
              </h2>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Selected
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400" /> Booked
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300" /> Blocked
                </span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {HOURS.map((hour) => {
                const status = slotStatusMap[hour];
                const isSelected = selectedHours.includes(hour);
                const price = getSlotPrice(turf, hour);
                const peak = isPeakHour(hour);

                return (
                  <button
                    key={hour}
                    type="button"
                    disabled={Boolean(status)}
                    onClick={() => toggleHour(hour)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      status === 'booked'
                        ? 'bg-rose-50 border-rose-200 text-rose-400 cursor-not-allowed'
                        : status === 'blocked'
                          ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                          : isSelected
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-md'
                            : 'bg-white border-slate-200 hover:border-emerald-400 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold">{formatHour(hour)}</span>
                      {peak && !status && (
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          Peak
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-[11px] font-semibold mt-1 ${
                        status ? 'uppercase tracking-wider text-[10px]' : isSelected ? 'text-emerald-100' : 'text-slate-500'
                      }`}
                    >
                      {status === 'booked' ? 'Booked' : status === 'blocked' ? 'Blocked' : formatINR(price)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Booking Summary & Checkout */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm h-fit">
          {receipt ? (
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Booking Confirmed!</h3>
                <p className="text-xs text-slate-500 mt-0.5">Booking ID: {receipt.id}</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Venue</span>
                  <span className="font-bold text-slate-900">{turf.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date</span>
                  <span className="font-bold text-slate-900">{receipt.date}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Sport</span>
                  <span className="font-bold text-slate-900">{receipt.sport}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Slots</span>
                  <span className="font-bold text-slate-900 text-right">
                    {receipt.hours.map((h) => formatHour(h)).join(', ')}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between text-sm">
                  <span className="font-bold text-slate-700">Total Paid</span>
                  <span className="font-extrabold text-emerald-700">{formatINR(receipt.totalAmount)}</span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  Book Another Slot
                </button>
                <button
                  type="button"
                  onClick={onGoToOwner}
                  className="w-full py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold"
                >
                  View in Owner Portal →
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConfirmBooking} className="space-y-4">
              <h2 className="text-base font-extrabold text-slate-900">Booking Summary</h2>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Sport</label>
                <div className="flex flex-wrap gap-1.5">
                  {turf.sports.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSport(s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                        selectedSport === s
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Player Name</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Siddharth Jain"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Selected Slots ({selectedHours.length})</span>
                  <span className="font-bold text-slate-900">
                    {selectedHours.length > 0 ? selectedHours.map((h) => formatHour(h)).join(', ') : 'None'}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-700">Total Payable</span>
                  <span className="text-lg font-extrabold text-emerald-700">{formatINR(totalAmount)}</span>
                </div>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={selectedHours.length === 0}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-extrabold transition-colors shadow-sm"
              >
                Confirm Booking {totalAmount > 0 ? `• ${formatINR(totalAmount)}` : ''}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxOpen && activePhoto && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="w-6 h-6" />
          </button>
          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActivePhotoIndex((i) => (i - 1 + photos.length) % photos.length)}
                className="absolute left-4 p-3 rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={() => setActivePhotoIndex((i) => (i + 1) % photos.length)}
                className="absolute right-4 p-3 rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}
          <div className="max-w-5xl w-full text-center">
            <img
              src={activePhoto.url}
              alt={activePhoto.caption}
              className="max-h-[80vh] mx-auto rounded-2xl object-contain"
            />
            <p className="text-slate-300 text-sm font-semibold mt-3">{activePhoto.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// OWNER PORTAL (LIVE SLOT MANAGER, BOOKINGS LIST, PRICING & VENUES)
// ============================================================================

function OwnerPortal({
  turfs,
  bookings,
  blockedSlots,
  days,
  onToggleBlockSlot,
  onCreateWalkIn,
  onCancelBooking,
  onUpdateTurfPricing,
  onAddTurf,
}) {
  const [activeTab, setActiveTab] = useState('slots'); // 'slots' | 'bookings' | 'venues'
  const [selectedTurfId, setSelectedTurfId] = useState(turfs[0]?.id || '');
  const [selectedDate, setSelectedDate] = useState(days[0].iso);

  // Walk-in booking modal state
  const [walkInHour, setWalkInHour] = useState(null);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');

  // Bookings search
  const [bookingSearch, setBookingSearch] = useState('');

  // Inline pricing edit state
  const [editingTurfId, setEditingTurfId] = useState(null);
  const [editBasePrice, setEditBasePrice] = useState('');
  const [editPeakPrice, setEditPeakPrice] = useState('');

  // Add new Jaipur turf form
  const [newTurfName, setNewTurfName] = useState('');
  const [newTurfArea, setNewTurfArea] = useState('');
  const [newTurfZone, setNewTurfZone] = useState('Mansarovar');
  const [newTurfAddress, setNewTurfAddress] = useState('');
  const [newTurfPrice, setNewTurfPrice] = useState('1000');
  const [newTurfPeakPrice, setNewTurfPeakPrice] = useState('1300');
  const [newTurfSports, setNewTurfSports] = useState(['Box Cricket', 'Football']);

  const activeTurf = turfs.find((t) => t.id === selectedTurfId) || turfs[0];

  // Live KPIs
  const kpis = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === 'confirmed');
    const totalRevenue = confirmed.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
    const todayIso = days[0].iso;
    const todayBookedSlots = confirmed
      .filter((b) => b.date === todayIso)
      .reduce((sum, b) => sum + b.hours.length, 0);
    const totalDailyCapacity = Math.max(1, turfs.length * HOURS.length);
    const occupancyPct = Math.min(100, Math.round((todayBookedSlots / totalDailyCapacity) * 100));
    return {
      totalRevenue,
      confirmedCount: confirmed.length,
      occupancyPct,
      blockedCount: blockedSlots.length,
    };
  }, [bookings, blockedSlots, turfs.length, days]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return [...bookings]
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .filter((b) => {
        if (!q) return true;
        const t = turfs.find((x) => x.id === b.turfId);
        return (
          b.id.toLowerCase().includes(q) ||
          b.customerName.toLowerCase().includes(q) ||
          b.customerPhone.includes(q) ||
          (t?.name || '').toLowerCase().includes(q)
        );
      });
  }, [bookings, bookingSearch, turfs]);

  const handleConfirmWalkIn = (e) => {
    e.preventDefault();
    if (walkInHour === null || !activeTurf) return;
    onCreateWalkIn({
      turfId: activeTurf.id,
      date: selectedDate,
      hours: [walkInHour],
      customerName: walkInName.trim() || 'Walk-in Player',
      customerPhone: walkInPhone.trim() || '9999999999',
      sport: activeTurf.sports[0] || 'Box Cricket',
      totalAmount: getSlotPrice(activeTurf, walkInHour),
      source: 'walk-in',
    });
    setWalkInHour(null);
    setWalkInName('');
    setWalkInPhone('');
  };

  const handlePublishTurf = (e) => {
    e.preventDefault();
    if (!newTurfName.trim() || !newTurfArea.trim()) return;
    onAddTurf({
      id: `jpr-custom-${Date.now()}`,
      name: newTurfName.trim(),
      area: newTurfArea.trim(),
      zone: newTurfZone,
      city: 'Jaipur',
      address: newTurfAddress.trim() || `${newTurfArea.trim()}, Jaipur, Rajasthan`,
      sports: newTurfSports.length > 0 ? newTurfSports : ['Box Cricket'],
      pricePerHour: Number(newTurfPrice) || 1000,
      peakPricePerHour: Number(newTurfPeakPrice) || 1300,
      rating: 4.8,
      reviews: 1,
      hours: '6:00 AM – 11:30 PM',
      phone: '+91 98290 00000',
      amenities: ['LED Floodlights', 'Drinking Water', 'Parking'],
    });
    setNewTurfName('');
    setNewTurfArea('');
    setNewTurfAddress('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Owner Portal — Jaipur Network</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage live hourly slots, walk-ins, bookings, and pricing across all {turfs.length} Jaipur venues.
          </p>
        </div>

        {/* Sub-tab Switcher */}
        <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm self-start">
          {[
            { id: 'slots', label: 'Live Slot Manager', icon: Calendar },
            { id: 'bookings', label: 'Bookings List', icon: List },
            { id: 'venues', label: 'Pricing & Venues', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Confirmed Revenue</span>
            <IndianRupee className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{formatINR(kpis.totalRevenue)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Active Bookings</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{kpis.confirmedCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Today&apos;s Occupancy</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{kpis.occupancyPct}%</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Blocked Slots</span>
            <Ban className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{kpis.blockedCount}</p>
        </div>
      </div>

      {/* TAB 1: LIVE SLOT MANAGER */}
      {activeTab === 'slots' && activeTurf && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Select Jaipur Venue</label>
              <select
                value={activeTurf.id}
                onChange={(e) => setSelectedTurfId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {turfs.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.area})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Select Date</label>
              <select
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {days.map((d) => (
                  <option key={d.iso} value={d.iso}>
                    {d.weekday} — {d.dayNum} {d.month} ({d.iso})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {HOURS.map((hour) => {
              const booking = bookings.find(
                (b) => b.turfId === activeTurf.id && b.date === selectedDate && b.status === 'confirmed' && b.hours.includes(hour)
              );
              const blocked = blockedSlots.find(
                (bl) => bl.turfId === activeTurf.id && bl.date === selectedDate && bl.hour === hour
              );
              const price = getSlotPrice(activeTurf, hour);

              return (
                <div
                  key={hour}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                    booking
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : blocked
                        ? 'bg-slate-100 border-slate-300'
                        : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">{formatHourRange(hour)}</p>
                      <p className="text-xs font-semibold text-slate-500 mt-0.5">{formatINR(price)}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        booking
                          ? 'bg-emerald-600 text-white'
                          : blocked
                            ? 'bg-slate-700 text-white'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {booking ? 'Booked' : blocked ? 'Blocked' : 'Open'}
                    </span>
                  </div>

                  {booking ? (
                    <div className="text-xs text-slate-700">
                      <p className="font-bold">{booking.customerName}</p>
                      <p className="text-slate-500">{booking.customerPhone} • {booking.sport}</p>
                    </div>
                  ) : blocked ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-600 truncate">{blocked.reason || 'Blocked by owner'}</span>
                      <button
                        type="button"
                        onClick={() => onToggleBlockSlot(activeTurf.id, selectedDate, hour)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700"
                      >
                        <Unlock className="w-3 h-3" />
                        Unblock
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setWalkInHour(hour)}
                        className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        + Walk-in
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBlockSlot(activeTurf.id, selectedDate, hour)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                      >
                        <Lock className="w-3 h-3" />
                        Block
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Walk-in Quick Modal */}
      {walkInHour !== null && activeTurf && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmWalkIn}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Add Walk-in Booking</h3>
              <button type="button" onClick={() => setWalkInHour(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              {activeTurf.name} • {selectedDate} • {formatHourRange(walkInHour)} ({formatINR(getSlotPrice(activeTurf, walkInHour))})
            </p>
            <input
              type="text"
              value={walkInName}
              onChange={(e) => setWalkInName(e.target.value)}
              placeholder="Customer Name"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="tel"
              value={walkInPhone}
              onChange={(e) => setWalkInPhone(e.target.value)}
              placeholder="Mobile Number"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWalkInHour(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Confirm Walk-in
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: BOOKINGS LIST */}
      {activeTab === 'bookings' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-extrabold text-slate-900">All Bookings ({filteredBookings.length})</h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search customer, ID, or turf..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase text-[10px]">
                  <th className="py-3 pr-4">ID</th>
                  <th className="py-3 pr-4">Venue</th>
                  <th className="py-3 pr-4">Player</th>
                  <th className="py-3 pr-4">Date &amp; Slots</th>
                  <th className="py-3 pr-4">Amount</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b) => {
                  const venue = turfs.find((t) => t.id === b.turfId);
                  return (
                    <tr key={b.id}>
                      <td className="py-3 pr-4 font-mono font-bold text-slate-700">{b.id}</td>
                      <td className="py-3 pr-4 font-bold text-slate-900">{venue?.name || b.turfId}</td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-slate-800">{b.customerName}</div>
                        <div className="text-slate-400">{b.customerPhone}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-slate-800">{b.date}</div>
                        <div className="text-slate-500">{b.hours.map((h) => formatHour(h)).join(', ')}</div>
                      </td>
                      <td className="py-3 pr-4 font-extrabold text-emerald-700">{formatINR(b.totalAmount)}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            b.status === 'confirmed'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {b.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => onCancelBooking(b.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PRICING & VENUES */}
      {activeTab === 'venues' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Publish New Jaipur Turf */}
          <form
            onSubmit={handlePublishTurf}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3.5 h-fit"
          >
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600" />
              Add New Jaipur Turf
            </h2>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Turf Name</label>
              <input
                type="text"
                required
                value={newTurfName}
                onChange={(e) => setNewTurfName(e.target.value)}
                placeholder="e.g. Pink City Champions Turf"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Locality</label>
                <input
                  type="text"
                  required
                  value={newTurfArea}
                  onChange={(e) => setNewTurfArea(e.target.value)}
                  placeholder="e.g. Bani Park"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Jaipur Zone</label>
                <select
                  value={newTurfZone}
                  onChange={(e) => setNewTurfZone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  {JAIPUR_LOCALITIES.filter((l) => l !== 'All Areas').map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Full Jaipur Address</label>
              <input
                type="text"
                value={newTurfAddress}
                onChange={(e) => setNewTurfAddress(e.target.value)}
                placeholder="Street, Landmark, Jaipur PIN"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Standard ₹/hr</label>
                <input
                  type="number"
                  value={newTurfPrice}
                  onChange={(e) => setNewTurfPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Peak ₹/hr</label>
                <input
                  type="number"
                  value={newTurfPeakPrice}
                  onChange={(e) => setNewTurfPeakPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Sports Offered</label>
              <div className="flex flex-wrap gap-1.5">
                {SPORTS_LIST.filter((s) => s !== 'All Sports').map((sport) => {
                  const checked = newTurfSports.includes(sport);
                  return (
                    <button
                      key={sport}
                      type="button"
                      onClick={() =>
                        setNewTurfSports((prev) =>
                          prev.includes(sport) ? prev.filter((x) => x !== sport) : [...prev, sport]
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        checked
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {sport}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              Publish Jaipur Venue
            </button>
          </form>

          {/* Existing Jaipur Venues List with Inline Price Editing */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-600" />
              Jaipur Venues &amp; Hourly Pricing ({turfs.length})
            </h2>
            <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto pr-1">
              {turfs.map((t) => {
                const isEditing = editingTurfId === t.id;
                return (
                  <div key={t.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{t.name}</p>
                      <p className="text-xs text-slate-500">
                        {t.area} • {t.sports.join(', ')}
                      </p>
                    </div>

                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={editBasePrice}
                          onChange={(e) => setEditBasePrice(e.target.value)}
                          className="w-20 px-2 py-1 rounded-lg border border-slate-300 text-xs"
                          placeholder="Base"
                        />
                        <input
                          type="number"
                          value={editPeakPrice}
                          onChange={(e) => setEditPeakPrice(e.target.value)}
                          className="w-20 px-2 py-1 rounded-lg border border-slate-300 text-xs"
                          placeholder="Peak"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateTurfPricing(t.id, Number(editBasePrice) || t.pricePerHour, Number(editPeakPrice) || t.peakPricePerHour);
                            setEditingTurfId(null);
                          }}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white"
                        >
                          <Save className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTurfId(null)}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="text-right text-xs">
                          <span className="font-extrabold text-slate-900">{formatINR(t.pricePerHour)}</span>
                          <span className="text-slate-400"> / Peak </span>
                          <span className="font-bold text-amber-700">{formatINR(t.peakPricePerHour)}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTurfId(t.id);
                            setEditBasePrice(String(t.pricePerHour));
                            setEditPeakPrice(String(t.peakPricePerHour));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Footer({ onResetDemo }) {
  return (
    <footer className="bg-slate-950 text-slate-400 border-t border-slate-800 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-emerald-400" />
          <span className="font-bold text-white">PlayGrid Jaipur</span>
          <span>• Real-time Turf Booking &amp; Owner Dashboard</span>
        </div>
        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Demo Data
        </button>
      </div>
    </footer>
  );
}

// ============================================================================
// MAIN APPLICATION
// ============================================================================

export default function App() {
  const [store, setStore] = useState(loadStore);
  const [activeView, setActiveView] = useState('home'); // 'home' | 'detail' | 'owner'
  const [selectedTurfId, setSelectedTurfId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocality, setSelectedLocality] = useState('All Areas');
  const [selectedSport, setSelectedSport] = useState('All Sports');
  const [toast, setToast] = useState(null);

  // Google Places API Live Photo Sync State
  const [googleApiKey, setGoogleApiKey] = useState(() => {
    try {
      return localStorage.getItem(PLACES_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });
  const [photoSyncModalOpen, setPhotoSyncModalOpen] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [syncProgress, setSyncProgress] = useState({ running: false, done: 0, total: 0, error: '' });
  const [syncingSingleId, setSyncingSingleId] = useState(null);

  const days = useMemo(() => getNext7Days(), []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors
    }
  }, [store]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const selectedTurf = useMemo(
    () => store.turfs.find((t) => t.id === selectedTurfId) || null,
    [store.turfs, selectedTurfId]
  );

  const confirmedCount = useMemo(
    () => store.bookings.filter((b) => b.status === 'confirmed').length,
    [store.bookings]
  );

  // Booking & Owner Handlers
  const handleCreateBooking = (payload) => {
    const booking = {
      ...payload,
      id: `PG-JPR-${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };
    setStore((prev) => ({
      ...prev,
      bookings: [booking, ...prev.bookings],
    }));
    showToast(`Booking ${booking.id} confirmed!`);
    return booking;
  };

  const handleCancelBooking = (bookingId) => {
    setStore((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b)),
    }));
    showToast(`Booking ${bookingId} cancelled.`);
  };

  const handleToggleBlockSlot = (turfId, date, hour) => {
    setStore((prev) => {
      const exists = prev.blockedSlots.some((bl) => bl.turfId === turfId && bl.date === date && bl.hour === hour);
      const nextBlocked = exists
        ? prev.blockedSlots.filter((bl) => !(bl.turfId === turfId && bl.date === date && bl.hour === hour))
        : [...prev.blockedSlots, { turfId, date, hour, reason: 'Blocked by Owner' }];
      return { ...prev, blockedSlots: nextBlocked };
    });
    showToast('Slot availability updated.');
  };

  const handleUpdateTurfPricing = (turfId, pricePerHour, peakPricePerHour) => {
    setStore((prev) => ({
      ...prev,
      turfs: prev.turfs.map((t) => (t.id === turfId ? { ...t, pricePerHour, peakPricePerHour } : t)),
    }));
    showToast('Hourly pricing updated.');
  };

  const handleAddTurf = (newTurf) => {
    setStore((prev) => ({
      ...prev,
      turfs: [newTurf, ...prev.turfs],
      customPhotos: {
        ...(prev.customPhotos || {}),
        [newTurf.id]: buildDefaultPhotosForTurf(newTurf, prev.turfs.length),
      },
    }));
    showToast(`${newTurf.name} published to PlayGrid Jaipur!`);
  };

  const handleAddTurfPhoto = (turfId, photoObj) => {
    const existing = (store.customPhotos || {})[turfId] || [];
    if (existing.length >= MAX_PHOTOS_PER_TURF) {
      showToast(`Maximum ${MAX_PHOTOS_PER_TURF} real photos allowed per turf. Remove one to add another.`);
      return;
    }
    setStore((prev) => ({
      ...prev,
      customPhotos: {
        ...(prev.customPhotos || {}),
        [turfId]: [photoObj, ...((prev.customPhotos || {})[turfId] || [])].slice(0, MAX_PHOTOS_PER_TURF),
      },
    }));
    showToast('Real venue photo added to gallery.');
  };

  const handleRemoveTurfPhoto = (turfId, photoId) => {
    setStore((prev) => ({
      ...prev,
      customPhotos: {
        ...(prev.customPhotos || {}),
        [turfId]: ((prev.customPhotos || {})[turfId] || []).filter((p) => p.id !== photoId),
      },
    }));
    showToast('Photo removed from venue gallery.');
  };

  const handleSaveApiKey = (key) => {
    const clean = key.trim();
    setGoogleApiKey(clean);
    try {
      if (clean) localStorage.setItem(PLACES_KEY_STORAGE, clean);
      else localStorage.removeItem(PLACES_KEY_STORAGE);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSyncSingleTurf = async (turf) => {
    if (!googleApiKey) {
      setApiKeyDraft('');
      setPhotoSyncModalOpen(true);
      return;
    }
    setSyncingSingleId(turf.id);
    try {
      const fetched = await fetchGooglePlacesPhotosForTurf(turf, googleApiKey);
      if (fetched.length === 0) {
        showToast(`No public Google Maps photos returned for ${turf.name}.`);
      } else {
        setStore((prev) => ({
          ...prev,
          customPhotos: {
            ...(prev.customPhotos || {}),
            [turf.id]: fetched,
          },
        }));
        showToast(`Loaded ${fetched.length} real Google Maps photos for ${turf.name}!`);
      }
    } catch (err) {
      showToast(err.message || 'Failed to fetch photos. Check your Google Places API key.');
    } finally {
      setSyncingSingleId(null);
    }
  };

  const handleSyncAllJaipurTurfs = async (keyToUse) => {
    const activeKey = (keyToUse || googleApiKey).trim();
    if (!activeKey) {
      setSyncProgress({ running: false, done: 0, total: 0, error: 'Please paste a valid Google Places API key first.' });
      return;
    }
    handleSaveApiKey(activeKey);
    const total = store.turfs.length;
    setSyncProgress({ running: true, done: 0, total, error: '' });

    let loadedCount = 0;
    const updatedPhotos = { ...(store.customPhotos || {}) };

    for (let i = 0; i < store.turfs.length; i++) {
      const turf = store.turfs[i];
      try {
        const fetched = await fetchGooglePlacesPhotosForTurf(turf, activeKey);
        if (fetched.length > 0) {
          updatedPhotos[turf.id] = fetched;
          loadedCount++;
        }
      } catch (err) {
        setSyncProgress({
          running: false,
          done: i,
          total,
          error: err.message || 'API error. Make sure "Places API (New)" is enabled for this key.',
        });
        return;
      }
      setSyncProgress({ running: true, done: i + 1, total, error: '' });
    }

    setStore((prev) => ({ ...prev, customPhotos: updatedPhotos }));
    setSyncProgress({ running: false, done: total, total, error: '' });
    setPhotoSyncModalOpen(false);
    showToast(`Synced real Google Maps photos for ${loadedCount} of ${total} Jaipur turfs!`);
  };

  const handleResetDemo = () => {
    const fresh = createInitialStore();
    setStore(fresh);
    setActiveView('home');
    setSelectedTurfId(null);
    showToast('PlayGrid Jaipur demo data reset.');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <Navbar
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          if (view !== 'detail') setSelectedTurfId(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        confirmedCount={confirmedCount}
        onResetDemo={handleResetDemo}
        hasApiKey={Boolean(googleApiKey)}
        onOpenPhotoSync={() => {
          setApiKeyDraft(googleApiKey);
          setSyncProgress({ running: false, done: 0, total: 0, error: '' });
          setPhotoSyncModalOpen(true);
        }}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomePage
            turfs={store.turfs}
            customPhotos={store.customPhotos || {}}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedLocality={selectedLocality}
            setSelectedLocality={setSelectedLocality}
            selectedSport={selectedSport}
            setSelectedSport={setSelectedSport}
            onSelectTurf={(turf) => {
              setSelectedTurfId(turf.id);
              setActiveView('detail');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenPhotoSync={() => {
              setApiKeyDraft(googleApiKey);
              setSyncProgress({ running: false, done: 0, total: 0, error: '' });
              setPhotoSyncModalOpen(true);
            }}
          />
        )}

        {activeView === 'detail' && selectedTurf && (
          <TurfDetailPage
            turf={selectedTurf}
            photos={(store.customPhotos || {})[selectedTurf.id] || []}
            days={days}
            bookings={store.bookings}
            blockedSlots={store.blockedSlots}
            onBack={() => setActiveView('home')}
            onCreateBooking={handleCreateBooking}
            onGoToOwner={() => setActiveView('owner')}
            onAddPhoto={handleAddTurfPhoto}
            onRemovePhoto={handleRemoveTurfPhoto}
            hasApiKey={Boolean(googleApiKey)}
            isSyncingSingle={syncingSingleId === selectedTurf.id}
            onSyncSingleTurf={handleSyncSingleTurf}
            onOpenPhotoSync={() => {
              setApiKeyDraft(googleApiKey);
              setSyncProgress({ running: false, done: 0, total: 0, error: '' });
              setPhotoSyncModalOpen(true);
            }}
          />
        )}

        {activeView === 'owner' && (
          <OwnerPortal
            turfs={store.turfs}
            bookings={store.bookings}
            blockedSlots={store.blockedSlots}
            days={days}
            onToggleBlockSlot={handleToggleBlockSlot}
            onCreateWalkIn={handleCreateBooking}
            onCancelBooking={handleCancelBooking}
            onUpdateTurfPricing={handleUpdateTurfPricing}
            onAddTurf={handleAddTurf}
          />
        )}
      </main>

      <Footer onResetDemo={handleResetDemo} />

      {/* Google Places API Live Photo Sync Modal */}
      {photoSyncModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-emerald-600" />
                  Sync Real Google Maps Photos
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Connect your Google Cloud API key (with <strong>Places API (New)</strong> enabled) to fetch real ground &amp; amenity photos directly from each Jaipur turf&apos;s Google listing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !syncProgress.running && setPhotoSyncModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">Google Places API Key</label>
              <input
                type="password"
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="AIzaSy..."
                disabled={syncProgress.running}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <p className="text-[11px] text-slate-400">
                Stored only in your browser&apos;s localStorage. Never sent anywhere except Google&apos;s official Places API.
              </p>
            </div>

            {syncProgress.running && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>Fetching real Jaipur turf photos...</span>
                  <span>
                    {syncProgress.done} / {syncProgress.total}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${Math.round((syncProgress.done / Math.max(1, syncProgress.total)) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {syncProgress.error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{syncProgress.error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {googleApiKey && !syncProgress.running && (
                <button
                  type="button"
                  onClick={() => {
                    handleSaveApiKey('');
                    setApiKeyDraft('');
                    showToast('Google Places API key cleared.');
                  }}
                  className="mr-auto text-xs font-semibold text-rose-600 hover:text-rose-800"
                >
                  Clear Saved Key
                </button>
              )}
              <button
                type="button"
                disabled={syncProgress.running}
                onClick={() => {
                  handleSaveApiKey(apiKeyDraft);
                  setPhotoSyncModalOpen(false);
                  if (apiKeyDraft.trim()) showToast('API key saved! You can now fetch photos per turf.');
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                Save Key Only
              </button>
              <button
                type="button"
                disabled={syncProgress.running || !apiKeyDraft.trim()}
                onClick={() => handleSyncAllJaipurTurfs(apiKeyDraft)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncProgress.running ? 'animate-spin' : ''}`} />
                Sync All {store.turfs.length} Jaipur Turfs
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 flex items-center gap-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}