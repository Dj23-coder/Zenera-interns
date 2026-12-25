import { useEffect } from 'react';
import { ApplicationForm } from './components/ApplicationForm';
import {
  BookIcon,
  BrandLogoIcon,
  ChestIcon,
  ChestProp,
  ClockIcon,
  CompassIcon,
  EmeraldIcon,
  EmeraldProp,
  InternProp,
  PaperIcon,
  PickaxeIcon,
  PickaxeProp,
  TorchProp,
} from './components/PixelIcons';
import { applyPixelTextures } from './utils/textures';

const PERKS = [
  {
    icon: <ClockIcon size={56} />,
    title: 'DURATION',
    value: '8 - 16 WEEKS',
    note: 'Flexible milestones',
  },
  {
    icon: <CompassIcon size={56} />,
    title: 'MODE',
    value: 'REMOTE / HYBRID',
    note: 'Work from any biome',
  },
  {
    icon: <EmeraldIcon size={56} />,
    title: 'CERTIFICATE',
    value: 'ON COMPLETION',
    note: 'Plus 24/7 workspace access',
  },
];

const FAQS = [
  {
    question: 'Who can apply?',
    answer: '3rd and 4th year students in CS and related branches.',
  },
  {
    question: 'Will I get a certificate?',
    answer: 'Yes, you get an internship completion certificate.',
  },
  {
    question: 'Can it lead to a full-time job?',
    answer: 'It can, if the company chooses to offer you one.',
  },
  {
    question: 'How does selection work?',
    answer: 'Submit your resume, then meet our founder live on Google Meet.',
  },
  {
    question: 'When does it start?',
    answer: 'Joining begins 2 January 2027.',
  },
  {
    question: 'How do I send my resume?',
    answer: 'Upload a PDF file (.pdf, max 4 MB). It is sent in PDF format to Zenera on WhatsApp.',
  },
  {
    question: 'Where can I work?',
    answer: 'Remote or hybrid. The Zenera incubation center is open 24/7.',
  },
  {
    question: 'When is the last date to apply?',
    answer: 'Applications close soon. Seats are very limited.',
  },
  {
    question: 'What are the working hours?',
    answer: 'For 4th years, about 6 to 7 hours a day, depending on the work. You get 2 days off a week.',
  },
  {
    question: 'What skills do I need?',
    answer: 'It varies by role. We run a crash course, so bring willingness, time and energy.',
  },
];

export default function App() {
  useEffect(() => {
    applyPixelTextures();
  }, []);

  return (
    <div className="min-h-screen bg-[#18181B]">
      <header className="bg-dirt-pixel border-t-[24px] border-[#55AA55] px-3 pt-5 text-center text-white" id="home">
        <div className="bg-stone-pixel stone-frame pixel-shadow relative mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-7 gap-y-3 px-[18px] py-2.5">
          <div className="font-pixel mr-auto flex items-center gap-2.5 text-[32px] leading-none">
            <BrandLogoIcon />
            <div>
              ZENERA
              <small className="block w-max bg-[#3b8f3b] px-2 text-[17px]">INTERNSHIPS</small>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-6 text-[24px]" aria-label="Primary">
            <a href="#apply">QUESTS</a>
            <a href="#perks">PERKS</a>
            <a href="#apply">INVENTORY</a>
            <a href="#faq">FAQ</a>
            <a className="quest-btn quest-btn-gold px-3.5 py-0.5 text-[24px]" href="#apply">
              APPLY NOW
            </a>
          </nav>

          <div
            className="hanging-sign pointer-events-none absolute top-[calc(100%+4px)] right-3 z-10 flex flex-col items-center sm:right-6"
            aria-label="Limited seats available, Apply soon"
          >
            <span className="h-[6px] w-[6px] border border-[#000] bg-[#e0ac2b]" aria-hidden="true" />
            <span className="-mt-[1px] h-5 w-[2px] bg-[#000] sm:h-7" aria-hidden="true" />
            <div className="font-pixel max-w-[148px] border-[3px] border-[#000] bg-[#18181B] px-2.5 py-1 text-center text-[15px] leading-[1.1] text-[#FDE047] shadow-[3px_3px_0_#000,inset_2px_2px_0_#e0ac2b55] sm:max-w-[168px] sm:text-[17px]">
              Limited seats available, Apply soon
            </div>
          </div>
        </div>

        <div className="font-pixel mt-8 mb-4 inline-block border-4 border-[#a57c52] bg-[#5C3D2E] px-[18px] py-1 text-[24px] max-sm:mt-24">
          SEASON 2026 QUEST • APPLICATIONS OPEN
        </div>
        <h1 className="hero-title">CRAFT YOUR CAREER</h1>
        <p className="pixel-shadow mt-2 mb-[22px] text-[21px] text-[#ffe9a8]">
          THE ULTIMATE INTERNSHIP ADVENTURE • BUILD REAL CODE • LEVEL UP YOUR SKILLS
        </p>
        <a className="quest-btn quest-btn-green px-7 py-1.5 text-[36px]" href="#apply">
          START QUEST
        </a>
        <p className="pixel-shadow mt-3 text-[#ffee55]">XP: 100% • LEVEL 1 INTERN</p>
        <div className="mx-auto mt-1 h-4 max-w-[460px] border-[3px] border-[#222] bg-[#5ddc3c]" />

        <div className="mx-auto mt-4 flex min-h-[70px] max-w-[1300px] flex-wrap items-end justify-between gap-3 pb-2 max-[600px]:justify-center">
          <div className="flex items-end gap-2.5">
            <InternProp />
            <ChestProp />
          </div>
          <div className="flex items-end gap-2.5">
            <TorchProp />
            <PickaxeProp />
            <EmeraldProp />
          </div>
        </div>
      </header>

      <section className="bg-obsidian-pixel" id="perks">
        <div className="mx-auto grid max-w-[1084px] grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-8 px-4 py-10">
          {PERKS.map((perk) => (
            <article
              key={perk.title}
              className="bg-stone-light card-frame flex flex-col items-center p-4 text-center"
            >
              {perk.icon}
              <h3 className="pixel-shadow mt-2 text-[28px]">{perk.title}</h3>
              <p className="mt-2 w-full border-[3px] border-[#222] bg-[#3338] p-2.5 text-[26px]">
                {perk.value}
                <small className="block text-[17px] text-[#ddd]">{perk.note}</small>
              </p>
            </article>
          ))}
        </div>
      </section>

      <div
        className="bg-stone-pixel stone-frame pixel-shadow mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-7 gap-y-3 px-[18px] py-2.5"
        id="roles"
      >
        <PickaxeIcon size={40} />
        <div className="font-pixel mr-auto text-[32px] leading-none">ZENERA INTERNSHIP QUEST</div>
        <nav className="flex flex-wrap gap-6 text-[24px]" aria-label="Section">
          <a href="#home">HOME</a>
          <a href="#apply">ROLES</a>
          <a href="#apply">APPLY</a>
          <a href="#faq">FAQ</a>
          <a href="#contact">CONTACT</a>
        </nav>
      </div>

      <main className="bg-obsidian-pixel px-3 pt-px pb-[30px]">
        <ApplicationForm />

        <div
          className="relative mx-auto -mt-1 flex w-max max-w-full justify-center gap-[3px] border-4 border-[#333] bg-[#999] p-[3px]"
          aria-hidden="true"
        >
          <span className="hotbar-slot">
            <PickaxeIcon size={28} />
          </span>
          <span className="hotbar-slot">
            <PaperIcon size={28} />
          </span>
          <span className="hotbar-slot">
            <CompassIcon size={28} />
          </span>
          <span className="hotbar-slot">
            <EmeraldIcon size={28} />
          </span>
          <span className="hotbar-slot">
            <BookIcon size={28} />
          </span>
          <span className="hotbar-slot">
            <ChestIcon size={28} />
          </span>
          <span className="hotbar-slot">
            <ClockIcon size={28} />
          </span>
        </div>
      </main>

      <section className="mx-auto max-w-[704px] px-4 pt-12 pb-[120px] text-[#eee]" id="faq">
        <h2 className="text-[40px]">FAQ</h2>
        {FAQS.map((item) => (
          <details key={item.question} className="border-b-[3px] border-[#555] py-2.5">
            <summary className="cursor-pointer">{item.question}</summary>
            <p className="mt-1 text-[#d4d4d8]">{item.answer}</p>
          </details>
        ))}

        <p className="mt-6" id="contact">
          Zenera Private Limited
          <br />
          Working Space - Incubation Center of RNSIT
          <br />
          <a className="hover:underline" href="tel:+919353739983">
            +91 93537 39983
          </a>{' '}
          |{' '}
          <a
            className="hover:underline"
            href="https://www.zeneraindia.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            www.zeneraindia.com
          </a>
        </p>
      </section>
    </div>
  );
}
