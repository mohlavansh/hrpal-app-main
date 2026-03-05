import { getEmployees, getPayroll, getAttendance } from './store';

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}

export async function processAIQuery(query: string): Promise<string> {
    const q = query.toLowerCase();
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentMonth = today.slice(0, 7);

    // Helper for matching any keyword in a list
    const hasAny = (keywords: string[]) => keywords.some(k => q.includes(k));
    // Helper for matching all keywords in a list
    const hasAll = (keywords: string[]) => keywords.every(k => q.includes(k));

    // 1. Pending Salaries
    if (hasAny(['pending', 'unpaid', 'due']) && hasAny(['salary', 'salaries', 'payroll', 'pay'])) {
        const payroll = getPayroll().filter(p => p.month === currentMonth && p.status !== 'approved');
        const count = payroll.length;
        if (count === 0) return `All salaries for ${currentMonth} have been approved.`;
        return `There are ${count} pending salaries for ${currentMonth}.`;
    }

    // 2. Total PF
    if (hasAny(['total', 'sum', 'how much']) && hasAny(['pf', 'provident fund'])) {
        const payroll = getPayroll().filter(p => p.month === currentMonth);
        const totalPF = payroll.reduce((sum, p) => sum + (p.pfDeduction || 0), 0);
        return `The total PF contribution for ${currentMonth} is ₹${totalPF.toLocaleString()}.`;
    }

    // 3. On Leave Today
    if (hasAny(['leave', 'absent', 'off today']) && hasAny(['today', 'who', 'currently'])) {
        const attendance = getAttendance().filter(a => a.date === today && a.status === 'leave');
        const employees = getEmployees();
        const names = attendance.map(a => {
            const emp = employees.find(e => e.id === a.employeeId);
            return emp ? emp.fullName : 'Unknown';
        });

        if (names.length === 0) return "No one is on leave today.";
        return `The following employees are on leave today: ${names.join(', ')}.`;
    }

    // 4. Total Employees / Headcount
    if (hasAny(['total', 'how many', 'count']) && hasAny(['employees', 'staff', 'people', 'workers', 'headcount'])) {
        const count = getEmployees().filter(e => e.status === 'active').length;
        return `There are currently ${count} active employees in the system.`;
    }

    // 5. Total Gross Salary
    if (hasAny(['total', 'sum', 'overall']) && hasAny(['gross'])) {
        const payroll = getPayroll().filter(p => p.month === currentMonth);
        const totalGross = payroll.reduce((sum, p) => sum + (p.grossSalary || 0), 0);
        return `The total gross salary for ${currentMonth} is ₹${totalGross.toLocaleString()}.`;
    }

    // 6. Department Headcount
    if (hasAny(['department', 'dept', 'team']) && hasAny(['how many', 'count', 'people', 'employees', 'staff'])) {
        const employees = getEmployees().filter(e => e.status === 'active');
        const depts: Record<string, number> = {};
        employees.forEach(e => {
            depts[e.department] = (depts[e.department] || 0) + 1;
        });

        // Check if asking about a specific department
        const specificDept = Object.keys(depts).find(d => q.includes(d.toLowerCase()));
        if (specificDept) {
            return `There are ${depts[specificDept]} active employees in the ${specificDept} department.`;
        }

        const deptList = Object.entries(depts).map(([dept, count]) => `${dept}: ${count}`).join(', ');
        return `Here is the headcount by department: ${deptList}.`;
    }

    // 7. Average Salary
    if (hasAny(['average', 'avg', 'mean']) && hasAny(['salary', 'pay'])) {
        const employees = getEmployees().filter(e => e.status === 'active');
        if (employees.length === 0) return "No active employees to calculate average salary.";

        const totalBase = employees.reduce((sum, e) => sum + e.basicSalary, 0);
        const avgSalary = Math.round(totalBase / employees.length);
        return `The average base salary across all active employees is ₹${avgSalary.toLocaleString()}.`;
    }

    // 8. Upcoming Birthdays (Current Month)
    if (hasAny(['birthday', 'birthdays', 'born'])) {
        const currentMonthNum = now.getMonth() + 1; // 1-12
        const employees = getEmployees().filter(e => e.status === 'active');
        const birthdayFolks = employees.filter(e => {
            if (!e.dateOfBirth) return false;
            const dob = new Date(e.dateOfBirth);
            return (dob.getMonth() + 1) === currentMonthNum;
        });

        if (birthdayFolks.length === 0) return "No one has a birthday this month.";
        return `Employees with birthdays this month: ${birthdayFolks.map(e => e.fullName).join(', ')}.`;
    }

    // 9. New Hires (Joined in last 30 days)
    if (hasAny(['new', 'recent', 'just joined']) && hasAny(['hire', 'hires', 'employee', 'staff'])) {
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const employees = getEmployees().filter(e => e.status === 'active');
        const newHires = employees.filter(e => e.joiningDate >= thirtyDaysAgo);

        if (newHires.length === 0) return "There are no new hires in the last 30 days.";
        return `New hires in the last 30 days: ${newHires.map(e => `${e.fullName} (${e.department})`).join(', ')}.`;
    }

    // Fallback: Google Gemini API (Universal intelligence)
    try {
        const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
        if (!apiKey) {
            return "I'm sorry, my advanced AI connection is missing an API key. I can still answer basic questions about pending salaries, PF, leave, or headcounts.";
        }

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

        const payload = {
            systemInstruction: {
                parts: [{ text: "You are a friendly, highly professional, and brief HR Assistant AI for a premium software company. Be helpful. Keep responses to 2-3 short sentences. If asked about something wildly irrelevant, gently steer it back to productivity." }]
            },
            contents: [{
                parts: [{ text: query }]
            }]
        };

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
            return data.candidates[0].content.parts[0].text;
        }

    } catch (e) {
        console.error("Gemini API error:", e);
    }

    return "I am currently calculating lots of payrolls and my external brain is temporarily busy. Ask me about pending salaries, total PF, people on leave, average salaries, department headcounts, or birthdays.";
}
