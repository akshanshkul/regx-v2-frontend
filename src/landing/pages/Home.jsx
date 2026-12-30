import React, { useLayoutEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import Hero from '../components/Hero';
import Features from '../components/Features';
import Workflow from '../components/Workflow';
import BetterWay from '../components/BetterWay';
import Impact from '../components/Impact';
import CustomDashboard from '../components/CustomDashboard';
import Testimonials from '../components/Testimonials';
import CTA from '../components/CTA';
import MediaShowcase from '../components/MediaShowcase';
import ProductFeatureShowcase from '../components/ProductFeatureShowcase';
import FAQs from '../components/FAQs';
import PlatformCapabilities from '../components/PlatformCapabilities';
import { FAQ_ITEMS } from '../components/faqItems';
import Promotions from '../../shared/Promotions';
import { ShieldCheck, Trophy, Landmark, GraduationCap, Medal } from 'lucide-react';

const siteUrl = 'https://regx.techcov.in/';
const siteImage = `${siteUrl}icons/icon-512.png`;
const pageTitle = 'Sports Event Management Software | RegX';
const pageDescription = 'Manage sports registrations, athlete categories, payments, tournament fixtures and live results in one platform. Built for arm wrestling and sports organizers across India.';
const organizationId = `${siteUrl}#organization`;
const structuredData = [
    {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': organizationId,
        name: 'RegX',
        url: siteUrl,
        logo: siteImage,
    },
    {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        '@id': `${siteUrl}#website`,
        name: 'RegX',
        url: siteUrl,
        publisher: { '@id': organizationId },
    },
    {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        '@id': `${siteUrl}#software`,
        name: 'RegX',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: siteUrl,
        image: siteImage,
        description: pageDescription,
        provider: { '@id': organizationId },
        featureList: [
            'Online sports event registration',
            'Athlete categories and entry management',
            'Tournament fixtures and draws',
            'Live event results and reports',
        ],
    },
    {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map(({ question, answer }) => ({
            '@type': 'Question',
            name: question,
            acceptedAnswer: {
                '@type': 'Answer',
                text: answer,
            },
        })),
    },
];

const Home = () => {
    useLayoutEffect(() => {
        document.head.querySelectorAll('[data-seo="server"]').forEach((node) => node.remove());
    }, []);

    return (
        <div>
            <Helmet>
                <title>{pageTitle}</title>
                <meta name="description" content={pageDescription} />
                <meta name="robots" content="index, follow, max-image-preview:large" />
                <meta property="og:type" content="website" />
                <meta property="og:site_name" content="RegX" />
                <meta property="og:title" content={pageTitle} />
                <meta property="og:description" content={pageDescription} />
                <meta property="og:url" content={siteUrl} />
                <meta property="og:image" content={siteImage} />
                <meta property="og:image:type" content="image/png" />
                <meta property="og:image:width" content="512" />
                <meta property="og:image:height" content="512" />
                <meta property="og:image:alt" content="RegX sports event management platform" />
                <meta property="og:locale" content="en_IN" />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content={pageTitle} />
                <meta name="twitter:description" content={pageDescription} />
                <meta name="twitter:image" content={siteImage} />
                <meta name="twitter:image:alt" content="RegX sports event management platform" />
                <link rel="canonical" href={siteUrl} />
                {structuredData.map((data) => (
                    <script key={data['@type']} type="application/ld+json">
                        {JSON.stringify(data)}
                    </script>
                ))}
            </Helmet>
            <Promotions placement="landing" />
            <Hero />
            {/* Trust Section */}
            <section className="border-y border-regx-line bg-white py-7">
                <div className="max-w-6xl mx-auto px-4">
                    <p className="text-center text-[10px] md:text-xs tracking-[0.18em] uppercase text-gray-400 mb-5 font-semibold">
                        Trusted by sports organizations across India
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-8 md:gap-14 text-gray-500 text-[11px] font-bold tracking-[0.1em]">
                        <span className="flex items-center gap-2"><ShieldCheck className="w-3.5 h-3.5" /> UPAWA</span>
                        <span className="flex items-center gap-2"><Trophy className="w-3.5 h-3.5" /> PRO PANJA LEAGUE</span>
                        <span className="flex items-center gap-2"><Landmark className="w-3.5 h-3.5" /> FEDERATIONS</span>
                        <span className="flex items-center gap-2"><GraduationCap className="w-3.5 h-3.5" /> COLLEGES</span>
                        <span className="flex items-center gap-2"><Medal className="w-3.5 h-3.5" /> SPORTS CLUBS</span>
                    </div>
                </div>
            </section>
            
            <Features />
            <ProductFeatureShowcase />
            <Workflow />
            <MediaShowcase />
            <PlatformCapabilities />
            <CustomDashboard />
            <BetterWay />
            <Impact />
            <Testimonials />
            <FAQs />
            <CTA />
        </div>
    );
};

export default Home;
