const fs = require('fs');

const depts = [
    'Admin & General', 'Human Resources', 'Sales', 'Finance', 'Front Office',
    'Food & Beverages', 'Food Production', 'Housekeeping', 'Engineering', 'Security'
];
const roles = {
    'Admin & General': ['General Manager'],
    'Human Resources': ['Human Resource Manager', 'Learning & Development', 'HR Associate'],
    'Sales': ['Director of Sales', 'Sales Executive'],
    'Finance': ['Unit Finance Controller', 'Finance Manager', 'Finance Executive', 'Finance Associate'],
    'Front Office': ['FOM', 'AFOM', 'Duty Manager', 'Guest Service Associate'],
    'Food & Beverages': ['Food & Beverage Manager', 'Banquet Manager', 'Restaurant Manager', 'Bar Manager', 'F&B Executive', 'F&B Captain', 'F&B Guest Service Associate'],
    'Food Production': ['Executive Chef', 'Sous Chef', 'Commis'],
    'Housekeeping': ['Executive Housekeeper', 'Assistant Housekeeper', 'Supervisor', 'Desk Attendant', 'Room Attendant'],
    'Engineering': ['Chief Engineer', 'Assistant Chief Engineer', 'Engineering Executive', 'Technician'],
    'Security': ['CSO', 'Security Supervisor', 'Security Officer', 'Security Guard']
};

const fnames = ['Rajesh', 'Priya', 'Amit', 'Sneha', 'Mohammed', 'Anita', 'Vikram', 'Kavita', 'Ravi', 'Sunita', 'Anil', 'Geeta', 'Manoj', 'Neelam', 'Suresh', 'Pooja', 'Deepak', 'Meena', 'Sanjay', 'Rekha'];
const lnames = ['Kumar', 'Sharma', 'Patel', 'Reddy', 'Ali', 'Desai', 'Singh', 'Nair', 'Gupta', 'Verma', 'Das', 'Joshi', 'Yadav', 'Iyer', 'Menon', 'Rao', 'Bose', 'Chatterjee', 'Ahluwalia', 'Kapoor'];

let employees = [];
for (let i = 1; i <= 150; i++) {
    const dept = depts[Math.floor(Math.random() * depts.length)];
    const roleList = roles[dept];
    const role = roleList[Math.floor(Math.random() * roleList.length)];
    const fname = fnames[Math.floor(Math.random() * fnames.length)];
    const lname = lnames[Math.floor(Math.random() * lnames.length)];
    const basicSalary = 15000 + Math.floor(Math.random() * 40000);
    const hra = Math.floor(basicSalary * 0.4);
    const allowances = Math.floor(basicSalary * 0.2);

    employees.push({
        id: i.toString(),
        employeeId: 'EMP' + i.toString().padStart(3, '0'),
        fullName: fname + ' ' + lname,
        phone: '98' + Math.floor(10000000 + Math.random() * 90000000).toString(),
        email: fname.toLowerCase() + '.' + lname.toLowerCase() + i + '@hotel.com',
        address: Math.floor(Math.random() * 100) + ' Park Street, City',
        joiningDate: '202' + Math.floor(2 + Math.random() * 3) + '-0' + Math.floor(1 + Math.random() * 9) + '-15',
        department: dept,
        role: role,
        basicSalary: basicSalary,
        hra: hra,
        allowances: allowances,
        deductions: 0,
        status: 'active',
        bankName: 'HDFC Bank',
        accountHolderName: fname + ' ' + lname,
        accountNumber: '123456789' + i,
        ifscCode: 'HDFC0001234',
        branchName: 'Main Branch',
        emergencyContactName: 'Contact ' + fname,
        emergencyRelationship: 'Spouse',
        emergencyPhone: '99' + Math.floor(10000000 + Math.random() * 90000000).toString(),
        emergencyAddress: 'Same as current',
        aadhaarNumber: '1234 5678 ' + Math.floor(1000 + Math.random() * 9000).toString(),
        panNumber: 'ABCDE' + Math.floor(1000 + Math.random() * 9000).toString() + 'F',
        uanNumber: '1000' + Math.floor(10000000 + Math.random() * 90000000).toString()
    });
}

const content = 'import { Employee } from "@/types";\n\nexport const SEED_EMPLOYEES: Employee[] = ' + JSON.stringify(employees, null, 2) + ';\n';
fs.writeFileSync('src/lib/mockEmployees.ts', content);
