import React from 'react';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { cn } from "@/utils/utils"
import { signIn } from 'next-auth/react';

export default function LoginForm({
  className,
  ...props
}: {
  className?: string;
  [key: string]: any;
}) {

  return (
    <div className={cn("flex items-center justify-center p-4", className)} {...props}>
      <div className="w-full max-w-4xl">
        <Card className="overflow-hidden bg-transparent shadow-none border-none">
          <CardContent className="grid md:grid-cols-1 min-h-[600px]">
            {/* Left side - Login Form */}
            <div className="flex flex-col justify-center p-8 md:p-12">
              <div className="max-w-sm mx-auto w-full space-y-8">
                {/* Logo/Brand */}
                <div className="text-center">
                  <div className="w-12 h-12 bg-gradient-to-r from-primary to-primary-foreground rounded-xl mx-auto mb-4 flex items-center justify-center">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                    Welcome to Skedit
                  </h1>
                  <p className="text-gray-500 mt-2 text-sm leading-relaxed">
                    Sign in to your account to continue
                  </p>
                </div>

                <div className="space-y-4">
                  <Button
                    type="submit"
                    className="w-full relative group"
                    onClick={() => signIn('google', {
                      callbackUrl: '/',
                      redirect: true
                    })}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                      <path
                        d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                        fill="currentColor"
                      />
                    </svg>
                    <span className="font-medium">Continue with Google</span>
                  </Button>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-500 leading-relaxed">
                    By continuing, you agree to our{' '}
                    <a href="#" className="text-blue-600 hover:text-blue-700 underline underline-offset-2">
                      Terms of Service
                    </a>{' '}
                    and{' '}
                    <a href="#" className="text-blue-600 hover:text-blue-700 underline underline-offset-2">
                      Privacy Policy
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}