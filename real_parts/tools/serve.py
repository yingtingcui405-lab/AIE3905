import argparse, json, logging, pathlib, sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT.parent/'autoparts_erp_project/catalog'))
from server import create_server
from real_adapter import RealERPAdapter
from real_gallery import RealGallery
from configuration import load_config

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int);parser.add_argument('--config');args=parser.parse_args()
    config=load_config(args.config)
    runtime=pathlib.Path(config['runtime_directory'])
    if (runtime/'strict-maintenance.json').exists():
        raise SystemExit('A validated catalogue update is in progress. Complete or roll back that update first.')
    if args.port:config['port']=args.port
    runtime.mkdir(parents=True,exist_ok=True)
    logging.basicConfig(filename=runtime/'catalog.log',level=logging.INFO)
    server=create_server(config,RealERPAdapter(config,pathlib.Path(config['erp_credentials_file'])),pathlib.Path(config['repository_path']))
    server.catalog.gallery=RealGallery(ROOT/'gallery',server.pim,enterprise=True)
    server.catalog.ensure(force=True)
    print('Real catalog ready: http://localhost:'+str(config['port'])+'/products.html',flush=True)
    try:server.serve_forever()
    finally:server.server_close()
if __name__=='__main__':main()
