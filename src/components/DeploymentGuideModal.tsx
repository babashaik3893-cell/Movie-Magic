import { Check, Copy, Server, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';

interface DeploymentGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const EC2_COMMANDS = `cd /opt/movie-magic
npm install && npm run build
python3 -m venv venv && source venv/bin/activate
pip install -r aws-backend/requirements.txt
python3 aws-backend/db_setup.py
sudo cp aws-backend/moviemagic.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now moviemagic
sudo cp aws-backend/nginx.conf /etc/nginx/sites-available/movie-magic
sudo ln -sf /etc/nginx/sites-available/movie-magic /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx`;

export function DeploymentGuideModal({ open, onClose }: DeploymentGuideModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(EC2_COMMANDS);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deploy-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative my-auto w-full max-w-2xl rounded-2xl border border-white/10 bg-[#12121a] p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close deployment guide"
          className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#a19bae] hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
          <Server className="h-4 w-4" aria-hidden="true" />
          <span>Ready to deploy — not yet live on AWS EC2</span>
        </div>

        <h2 id="deploy-modal-title" className="font-display mt-2 text-2xl font-bold text-white">
          Public AWS EC2 Deployment Package
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#a19bae]">
          This preview runs live on an Express backend with atomic seat locking. The full Python Flask, Boto3, DynamoDB, SNS, Gunicorn, and Nginx deployment bundle is included under <code className="font-mono text-violet-300">/aws-backend/</code> for launching publicly on Amazon EC2.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 border-y border-white/[0.08] py-5 text-sm sm:grid-cols-2">
          <div>
            <h3 className="font-semibold text-white">Cloud Stack</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#a19bae]">
              Python Flask + Boto3 behind Gunicorn &amp; Nginx on Ubuntu EC2, DynamoDB conditional seat transactions, and SNS email confirmations.
            </p>
          </div>
          <div>
            <h3 className="flex items-center gap-1.5 font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              IAM Role Security
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#a19bae]">
              Uses the attached EC2 IAM Role (<code className="font-mono text-[#d6d1df]">iam-policy.json</code>) with zero hardcoded AWS access keys. Open ports 80/443 in your Security Group.
            </p>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-[#d6d1df]">EC2 Setup Commands</span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-2.5 py-1 text-xs text-[#d6d1df] hover:bg-white/10 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#09090d] p-4 font-mono text-xs leading-relaxed text-[#d6d1df]">
            <code>{EC2_COMMANDS}</code>
          </pre>
        </div>

        <p className="mt-4 text-xs text-[#8f889e]">
          See <code className="font-mono text-[#c9c3d4]">aws-backend/DEPLOY_EC2.md</code> for IAM role creation, SNS topic subscription, environment variables, and Certbot HTTPS configuration so users from any city can access your public URL.
        </p>
      </div>
    </div>
  );
}
