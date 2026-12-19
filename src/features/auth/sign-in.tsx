import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, getApiErrorMessage } from '@/lib/api'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function SignIn() {
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault()

    if (phone.length < 7) {
      toast.error('Please enter a valid phone number')
      return
    }

    setLoading(true)

    try {
      const fullPhone = `+220${phone}`

      // Admin portal endpoint: the server refuses to send an OTP to a number
      // that isn't an ADMIN or VENDOR, so non-staff can't reach the OTP step.
      await api.post('/auth/admin/send-otp', {
        phone: fullPhone,
      })

      // Store phone number for OTP verification
      localStorage.setItem('temp_phone', fullPhone)

      toast.success('OTP sent to your phone number')

      // Navigate to OTP verification page
      navigate({ to: '/otp' })
    } catch (error: unknown) {
      const err = error as {
        response?: { status?: number; data?: { message?: string } }
      }

      if (err.response?.status === 429) {
        toast.error(
          'Too many requests. Please wait a few minutes before trying again.'
        )
      } else {
        toast.error(
          getApiErrorMessage(error, 'Failed to send OTP. Please try again.')
        )
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className='relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-orange-50 via-white to-orange-100/60 p-4'>
      {/* subtle brand glow */}
      <div className='pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-orange-500/10 blur-3xl' />
      <div className='pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-orange-500/10 blur-3xl' />

      <Card className='relative w-full max-w-md border-orange-100/80 shadow-xl shadow-orange-500/5'>
        <CardHeader className='space-y-4 text-center'>
          <div className='mx-auto flex w-fit items-center justify-center rounded-2xl bg-white px-6 py-3 shadow-sm ring-1 ring-black/5'>
            <img
              src='/images/terango-logo.png'
              alt='TeranGO'
              className='h-9 w-auto'
            />
          </div>
          <div className='space-y-1'>
            <CardTitle className='text-xl font-semibold tracking-tight'>
              Admin Portal
            </CardTitle>
            <CardDescription className='text-base'>
              Enter your phone number to receive a verification code
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSendOTP} className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='phone'>Phone Number</Label>
              <div className='flex gap-2'>
                <div className='bg-muted flex items-center gap-2 rounded-md border px-3 py-2'>
                  <span className='text-lg'>🇬🇲</span>
                  <span className='font-medium'>+220</span>
                </div>
                <Input
                  id='phone'
                  placeholder='87 712 3456'
                  type='tel'
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  disabled={loading}
                  className='flex-1 text-lg'
                  autoFocus
                  // 9 digits since PURA's migration; old 7-digit numbers still
                  // work and the server finds the account either way.
                  maxLength={9}
                />
              </div>
              <p className='text-muted-foreground text-xs'>
                We'll send you a 4-digit verification code
              </p>
            </div>

            <Button
              type='submit'
              className='w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600'
              disabled={loading || phone.length < 7}
              size='lg'
            >
              {loading && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </Button>
          </form>

          <div className='text-muted-foreground mt-6 text-center text-sm'>
            <p>For Super Admin or Vendor access only</p>
            <p className='mt-1 text-xs'>
              Only Gambian phone numbers (+220) are accepted
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
