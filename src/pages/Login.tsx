import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Building2, Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

const Login = () => {
  const [email, setEmail] = useState('hr@hotel.com');
  const [password, setPassword] = useState('hr123');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      const success = login(email, password);
      if (success) navigate('/dashboard');
      setLoading(false);
    }, 500);
  };

  return (
    <div className="min-h-screen flex items-center justify-center apple-mesh-bg bg-background/30 p-4 font-sans">
      <div className="w-full max-w-[450px] liquid-glass-card rounded-3xl shadow-md border border-white/20 dark:border-white/10 overflow-hidden">
        <div className="px-10 py-12">
          <div className="flex flex-col items-center justify-center mb-8">
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-4xl font-normal text-foreground font-semibold mb-2">Sign in</h1>
            <p className="text-foreground text-base mt-1 text-center font-medium">Use your PayrollPro Account</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 mt-10">
            <div className="space-y-1">
              <Input
                id="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Email or phone"
                className="w-full h-14 px-4 text-base rounded-md border-gray-300 dark:border-border focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent placeholder:text-muted-foreground"
                required
              />
            </div>
            <div className="space-y-1">
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-14 px-4 text-base rounded-md border-gray-300 dark:border-border focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent pr-12 placeholder:text-muted-foreground"
                  required
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div className="flex justify-between items-center pt-8">
              <button type="button" className="text-[15px] text-primary font-medium hover:text-primary/80 transition-colors">
                Forgot password?
              </button>
              <Button type="submit" disabled={loading} className="bg-primary hover:bg-primary/90 text-white rounded-full px-6 h-10 shadow-none font-medium text-[15px]">
                {loading ? 'Signing in...' : 'Next'}
              </Button>
            </div>
          </form>
        </div>

        <div className="bg-muted/30 px-10 py-6 border-t border-border">
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest mb-3">Demo Accounts</p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="liquid-glass-card p-3 border border-white/20 dark:border-white/10 hover:border-primary/50 cursor-pointer transition-colors" onClick={() => { setEmail('hr@hotel.com'); setPassword('hr123'); }}>
              <p className="font-semibold text-foreground text-[13px]">HR Admin</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">hr@hotel.com</p>
            </div>
            <div className="liquid-glass-card p-3 border border-white/20 dark:border-white/10 hover:border-primary/50 cursor-pointer transition-colors" onClick={() => { setEmail('ufc@hotel.com'); setPassword('ufc123'); }}>
              <p className="font-semibold text-foreground text-[13px]">Finance (UFC)</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">ufc@hotel.com</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
