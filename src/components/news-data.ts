import type { ImageSourcePropType } from 'react-native';

export type NewsItem = {
  id: string;
  title: string;
  date: string;
  badge: string;
  source: string;
  image: ImageSourcePropType;
  summary: string;
  body: string[];
};

export const NEWS_ITEMS: NewsItem[] = [
  {
    id: '1',
    title: 'Nitin Nabin to take charges as BJP President',
    date: '23 July, 2026',
    badge: 'Latest News',
    source: 'ANI',
    image: require('../../assets/images/home/news-nitin-nabin.jpg'),
    summary:
      'BJP announces leadership transition as Nitin Nabin prepares to take charge as party president.',
    body: [
      'The Bharatiya Janata Party is set for a significant leadership transition as Nitin Nabin prepares to take charge as BJP President.',
      'Party leaders across states have welcomed the move, calling it a step toward stronger organisational focus and grassroots mobilisation.',
      'Karyakartas are expected to accelerate outreach through social media, booth-level meetings, and public programmes in the coming weeks.',
      'Officials said the new leadership will prioritise digital communication, cadre training, and timely campaign messaging nationwide.',
    ],
  },
  {
    id: '2',
    title: 'PM Modi launches nationwide digital karyakarta drive',
    date: '20 July, 2026',
    badge: 'Campaign',
    source: 'BJP',
    image: require('../../assets/images/editor/modi.png'),
    summary:
      'A new digital outreach programme will help workers create and share campaign posts faster.',
    body: [
      'Prime Minister Narendra Modi launched a nationwide digital karyakarta drive to strengthen online communication.',
      'The programme encourages workers to use ready templates for festivals, schemes, and political updates.',
      'State units will conduct training workshops so booth-level workers can create professional posts in regional languages.',
      'Party spokespersons said the initiative will improve consistency and speed of messaging across platforms.',
    ],
  },
  {
    id: '3',
    title: 'Amit Shah reviews booth-level organisational strength',
    date: '18 July, 2026',
    badge: 'Organisation',
    source: 'PTI',
    image: require('../../assets/images/editor/amit-shah.png'),
    summary:
      'Union Home Minister Amit Shah reviewed booth-level readiness and cadre engagement plans.',
    body: [
      'Union Home Minister Amit Shah held a detailed review of booth-level organisational strength with state presidents.',
      'Discussions covered membership growth, local issue tracking, and youth mobilisation strategies.',
      'Leaders were asked to intensify door-to-door contact and social media coordination before major festivals.',
      'The review concluded with targets for weekly reporting and creative content circulation among workers.',
    ],
  },
  {
    id: '4',
    title: 'Government schemes outreach week begins across states',
    date: '15 July, 2026',
    badge: 'Schemes',
    source: 'PIB',
    image: require('../../assets/images/home/scheme.png'),
    summary:
      'Workers will create posts highlighting PM Awas, Ayushman Bharat, PM Kisan and more.',
    body: [
      'A week-long government schemes outreach campaign has begun across multiple states.',
      'Karyakartas will share creatives on housing, health, farming support, and rural development schemes.',
      'Local units are organising awareness camps alongside digital campaigns for wider reach.',
      'Officials said clear visual posts help citizens understand benefits and application steps more easily.',
    ],
  },
  {
    id: '5',
    title: 'Festival greeting templates released for karyakartas',
    date: '12 July, 2026',
    badge: 'Festival',
    source: 'BJP Media',
    image: require('../../assets/images/home/festival.png'),
    summary:
      'New multilingual festival templates are now available for quick social media sharing.',
    body: [
      'The party media cell released a fresh pack of festival greeting templates for karyakartas.',
      'Designs support Gujarati, Hindi, Marathi and English with editable text and photo slots.',
      'Workers can download HD posts and share them on WhatsApp, Instagram and Facebook in minutes.',
      'The release aims to keep festival messaging consistent while allowing local personalisation.',
    ],
  },
];
