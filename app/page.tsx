import { redirect } from 'next/navigation';

export default function Home() {
  // Langsung arahkan ke dashboard admin
  redirect('/admin/dashboard');
}