"use client";

import React from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Navbar } from "@/components/Navbar";
import { Premios } from "@/components/Premios";

export default function PremiosPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#0B0D12] text-slate-200 flex flex-col">
        <Navbar />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 space-y-6">
          <Premios />
        </main>
      </div>
    </ProtectedRoute>
  );
}
