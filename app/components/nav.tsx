'use client'
import { Avatar, AvatarFallback } from "./ui/avatar";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { UserType } from "@/app/page";


export const Nav = () => {
    const router = useRouter();
    const { data: session, status } = useSession();
    const [user, setUser] = useState<UserType | undefined>(session?.user);

    useEffect(() => {
        if (session?.user) {
            setUser(session.user as UserType);
        } else {
            setUser(undefined);
        }
    }, [session]);
    return (
        <header className="sticky flex items-center justify-center top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container max-w-7xl flex h-16 items-center justify-between">
                <Link href="/" className="flex items-center gap-3 justify-center space-x-3">
                    <div className="size-9 bg-gradient-to-r from-primary to-primary-foreground rounded-xl mx-auto mb-4 flex items-center justify-center">
                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                    </div>
                    <h1 className="text-2xl font-mono font-bold bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
                        skedit
                    </h1>
                </Link>

                {status === 'authenticated' ? (<div className="flex items-center space-x-4">
                    <div className="hidden text-right sm:block">
                        <p className="text-sm font-medium text-foreground">
                            {user?.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {user?.email}
                        </p>
                    </div>
                    <Avatar className="h-10 w-10">
                        <AvatarFallback className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground font-semibold">
                            {user?.name?.split(' ')?.map((n) => n[0].toUpperCase()).join('') || 'U'}
                        </AvatarFallback>
                    </Avatar>
                </div>) : (
                    <Button onClick={() => router.push('/auth/login')} className="w-full max-w-24 sm:w-auto">
                        Login
                    </Button>
                )
                }
            </div>
        </header>

    )
}