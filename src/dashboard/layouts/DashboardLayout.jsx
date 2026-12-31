import api, { getAccountId, setAccountId } from '../../services/api';
import StaffWorkspace from '../pages/StaffWorkspace';
import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import DashboardNavbar from '../components/DashboardNavbar';
import MobileNumberPrompt from '../components/MobileNumberPrompt';
import Promotions from '../../shared/Promotions';
import EmailVerificationPrompt from '../components/EmailVerificationPrompt';

const DashboardLayout = () => {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // The API reads the active account from shared storage on every request.
    useEffect(() => {
        const switched = event => {
            if (event.key === 'regx_account') window.location.assign('/dashboard');
        };
        window.addEventListener('storage', switched);
        return () => window.removeEventListener('storage', switched);
    }, []);
    const accountId = getAccountId();
    const [workspace, setWorkspace] = useState(null);
    useEffect(() => {
        if (!accountId) return;
        let active = true;
        api.get('/team/workspace')
            .then(result => { if (active) setWorkspace(result); })
            .catch(() => { if (active) setWorkspace({ error: true }); });
        return () => { active = false; };
    }, [accountId]);

    if (accountId && !workspace) return <main className="p-8">Loading team access...</main>;
    if (accountId && !workspace.account) return (
        <main className="p-8">
            <p>Could not load this team's permissions.</p>
            <button className="underline" onClick={() => window.location.reload()}>Retry</button>
            <button className="ml-4 underline" onClick={() => {
                setAccountId(null);
                window.location.assign('/dashboard');
            }}>Return to my account</button>
        </main>
    );
    if (accountId && workspace.account.restricted) return <StaffWorkspace workspace={workspace} />;

    return (
        <div className="min-h-screen bg-gray-50 has-[[data-white-page]]:bg-white flex">
            <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
            
            <div className="flex-1 lg:ml-64 flex flex-col min-w-0 min-h-screen transition-all">
                <DashboardNavbar setIsOpen={setSidebarOpen} />
                
                <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-8xl mx-auto w-full">
                    <MobileNumberPrompt />
                    <EmailVerificationPrompt />
                    <Promotions placement="dashboard" />
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default DashboardLayout;
